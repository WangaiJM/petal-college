// Cohorts, and who trains each unit in them. Admins manage both; staff can view them.
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { Attempt } from "../assessment/attempt.model.js";
import { Attachment } from "../attachments/attachment.model.js";
import { Register } from "../attendance/register.model.js";
import { Entry } from "../cdacc/entry.model.js";
import { Invoice } from "../fees/invoice.model.js";
import { Evidence } from "../portfolio/evidence.model.js";
import { Verification } from "../portfolio/verification.model.js";
import { Programme } from "../programmes/programme.model.js";
import { ProgressionRun } from "../progression/progressionRun.model.js";
import { Unit, unitView, unitsOf } from "../programmes/unit.model.js";
import { Lesson } from "../timetable/lesson.model.js";
import { StoreMove } from "../store/storeMove.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import { User } from "../users/user.model.js";
import { Cohort, INTAKE_MONTHS, cohortName } from "./cohort.model.js";
import { UnitTrainer } from "./unitTrainer.model.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "staff"));

const cohortSchema = z.object({
  intakeMonth: z.number().refine((m) => INTAKE_MONTHS.includes(m as 1 | 5 | 9), "Pick January, May or September"),
  intakeYear: z.number().int().min(2015, "Enter a valid year").max(2100, "Enter a valid year"),
  group: z.string().trim().max(10, "The group can be at most 10 characters"), // "" when there is only one
  currentModule: z.number().int().min(1),
  yearOfStudy: z.number().int().min(1).max(6),
  coordinatorId: z.string(), // "" means nobody yet
  verifierId: z.string().optional(), // "" means nobody yet; left out means no change
  isActive: z.boolean(),
});

const newCohortSchema = cohortSchema.extend({ programmeId: z.string().min(1, "Pick a programme") });

const trainerSchema = z.object({
  unitId: z.string().min(1, "Pick a unit"),
  trainerId: z.string(), // "" removes the trainer
});

// Who can train or look after a cohort. Never the super admin, whose account other admins must not see.
const TRAINER_FILTER = { role: { $in: ["staff", "admin"] }, isSuperAdmin: { $ne: true } };
const personPopulate = { select: "firstName lastName", match: { isSuperAdmin: { $ne: true } } };

type Person = { _id: unknown; firstName: string; lastName: string } | null | undefined;

type CohortRecord = {
  _id: unknown;
  programme: { _id: unknown; name: string; code: string; modules: string[] } | null;
  intakeMonth: number;
  intakeYear: number;
  group?: string | null;
  currentModule: number;
  yearOfStudy: number;
  coordinator?: Person;
  verifier?: Person;
  isActive: boolean;
};

function personName(person: Person) {
  return person ? `${person.firstName} ${person.lastName}` : undefined;
}

function cohortView(c: CohortRecord, traineeCount: number) {
  return {
    id: String(c._id),
    name: cohortName(c, c.programme?.code ?? ""),
    programmeId: String(c.programme?._id),
    programmeName: c.programme?.name ?? "",
    modules: c.programme?.modules ?? [],
    intakeMonth: c.intakeMonth,
    intakeYear: c.intakeYear,
    group: c.group ?? "",
    currentModule: c.currentModule,
    yearOfStudy: c.yearOfStudy,
    coordinatorId: c.coordinator ? String(c.coordinator._id) : undefined,
    coordinatorName: personName(c.coordinator),
    verifierId: c.verifier ? String(c.verifier._id) : undefined,
    verifierName: personName(c.verifier),
    isActive: c.isActive,
    traineeCount, // active ones
  };
}

async function findCohort(id: unknown) {
  const cohort = await Cohort.findById(id).catch(() => null);
  if (!cohort) throw new ApiError(404, "Cohort not found.");
  return cohort;
}

async function findTrainer(id: string) {
  const trainer = await User.findOne({ _id: id, isActive: true, ...TRAINER_FILTER } as Record<string, unknown>).catch(() => null);
  if (!trainer) throw new ApiError(400, "Pick an active staff member.");
  return trainer;
}

async function checkNotDuplicate(
  programme: { _id: unknown; code: string },
  data: z.infer<typeof cohortSchema>,
  exceptId?: string,
) {
  const existing = await Cohort.findOne({
    programme: programme._id,
    intakeMonth: data.intakeMonth,
    intakeYear: data.intakeYear,
    group: data.group.toUpperCase(),
  } as Record<string, unknown>);
  if (existing && existing.id !== exceptId) {
    throw new ApiError(409, `${cohortName(existing, programme.code)} already exists. Give this one a different group, e.g. B.`);
  }
}

function checkModule(programme: { name: string; modules: string[] }, currentModule: number) {
  if (currentModule > programme.modules.length) {
    throw new ApiError(400, `${programme.name} has no module ${currentModule}.`);
  }
}

// GET /api/cohorts — newest intake first.
router.get("/", async (_req, res) => {
  const cohorts = (await Cohort.find()
    .sort({ intakeYear: -1, intakeMonth: -1, group: 1 })
    .populate("programme", "name code modules")
    .populate({ path: "coordinator", ...personPopulate })
    .populate({ path: "verifier", ...personPopulate })
    .lean()) as unknown as CohortRecord[];
  const counts = await Trainee.aggregate<{ _id: unknown; count: number }>([
    { $match: { status: "active", cohort: { $ne: null } } },
    { $group: { _id: "$cohort", count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map((c) => [String(c._id), c.count]));
  res.json({ cohorts: cohorts.map((c) => cohortView(c, countById.get(String(c._id)) ?? 0)) });
});

// GET /api/cohorts/trainers — staff who can be picked.
router.get("/trainers", requireRole("admin"), async (_req, res) => {
  const trainers = await User.find({ isActive: true, ...TRAINER_FILTER } as Record<string, unknown>).sort({ firstName: 1, lastName: 1 });
  res.json({
    trainers: trainers.map((t) => ({ id: t.id as string, name: `${t.firstName} ${t.lastName}`, position: t.position })),
  });
});

// GET /api/cohorts/my-units — what the logged-in trainer teaches, in cohorts still running.
router.get("/my-units", async (req, res) => {
  type Row = { _id: unknown; cohort: CohortRecord | null; unit: Parameters<typeof unitView>[0] | null };
  const rows = (await UnitTrainer.find({ trainer: req.user!._id })
    .populate({ path: "cohort", match: { isActive: true }, populate: { path: "programme", select: "name code modules" } })
    .populate("unit")
    .lean()) as unknown as Row[];
  const units = rows
    .flatMap((row) => {
      if (!row.cohort?.programme || !row.unit) return [];
      return {
        id: String(row._id),
        cohortId: String(row.cohort._id),
        cohortName: cohortName(row.cohort, row.cohort.programme.code),
        programmeName: row.cohort.programme.name,
        currentModule: row.cohort.currentModule,
        unit: unitView(row.unit),
      };
    })
    .sort((a, b) => a.cohortName.localeCompare(b.cohortName) || a.unit.moduleNumber - b.unit.moduleNumber || a.unit.code.localeCompare(b.unit.code));
  res.json({ units });
});

// GET /api/cohorts/:id — one cohort, with its programme's units and who trains each.
router.get("/:id", async (req, res) => {
  const cohort = await findCohort(req.params.id);
  await cohort.populate([{ path: "programme", select: "name code modules" }, { path: "coordinator", ...personPopulate }, { path: "verifier", ...personPopulate }]);
  const record = cohort.toObject() as unknown as CohortRecord;

  const [units, trainers, traineeCount] = await Promise.all([
    unitsOf(record.programme?._id),
    UnitTrainer.find({ cohort: cohort._id }).populate({ path: "trainer", ...personPopulate }).lean(),
    Trainee.countDocuments({ cohort: cohort._id, status: "active" }),
  ]);
  const trainerByUnit = new Map(trainers.map((t) => [String(t.unit), t.trainer as unknown as Person]));

  res.json({
    cohort: cohortView(record, traineeCount),
    units: units.map((unit) => {
      const trainer = trainerByUnit.get(String(unit._id));
      return { ...unitView(unit), trainerId: trainer ? String(trainer._id) : undefined, trainerName: personName(trainer) };
    }),
  });
});

router.post("/", requireRole("admin"), async (req, res) => {
  const { programmeId, coordinatorId, verifierId, ...data } = newCohortSchema.parse(req.body);
  const programme = await Programme.findById(programmeId).catch(() => null);
  if (!programme) throw new ApiError(400, "That programme no longer exists.");
  if (!programme.isActive) throw new ApiError(400, `${programme.name} is not offered at the moment.`);
  checkModule(programme, data.currentModule);
  await checkNotDuplicate(programme, { ...data, coordinatorId });

  const cohort = await Cohort.create({
    ...data,
    programme: programme._id,
    coordinator: coordinatorId ? (await findTrainer(coordinatorId))._id : undefined,
    verifier: verifierId ? (await findTrainer(verifierId))._id : undefined,
  });
  const name = cohortName(cohort, programme.code);
  res.locals.auditLabel = name;
  res.status(201).json({ message: `${name} added.`, id: cohort.id });
});

// The programme can't be changed: its units and trainers belong to it.
router.patch("/:id", requireRole("admin"), async (req, res) => {
  const { coordinatorId, verifierId, ...data } = cohortSchema.parse(req.body);
  const cohort = await findCohort(req.params.id);
  const programme = await Programme.findById(cohort.programme);
  if (!programme) throw new ApiError(400, "This cohort's programme no longer exists.");
  checkModule(programme, data.currentModule);
  await checkNotDuplicate(programme, { ...data, coordinatorId }, cohort.id);

  cohort.set(data);
  // A coordinator who was already there stays, even if their account has since been switched off.
  if (!coordinatorId) cohort.set("coordinator", undefined);
  else if (coordinatorId !== String(cohort.coordinator)) cohort.coordinator = (await findTrainer(coordinatorId))._id;
  if (verifierId === "") cohort.set("verifier", undefined);
  else if (verifierId && verifierId !== String(cohort.verifier)) cohort.verifier = (await findTrainer(verifierId))._id;
  await cohort.save();

  const name = cohortName(cohort, programme.code);
  res.locals.auditLabel = name;
  res.json({ message: `${name} saved.` });
});

// PUT /api/cohorts/:id/trainers — set (or with trainerId "" remove) the trainer of one unit.
router.put("/:id/trainers", requireRole("admin"), async (req, res) => {
  const { unitId, trainerId } = trainerSchema.parse(req.body);
  const cohort = await findCohort(req.params.id);
  const unit = await Unit.findOne({ _id: unitId, programme: cohort.programme }).catch(() => null);
  if (!unit) throw new ApiError(400, "That unit is not in this cohort's programme.");
  res.locals.auditLabel = unit.name;

  if (!trainerId) {
    await UnitTrainer.deleteOne({ cohort: cohort._id, unit: unit._id });
    res.json({ message: `${unit.name} has no trainer now.` });
    return;
  }
  const trainer = await findTrainer(trainerId);
  await UnitTrainer.updateOne({ cohort: cohort._id, unit: unit._id }, { trainer: trainer._id }, { upsert: true });
  res.json({ message: `${trainer.firstName} ${trainer.lastName} now trains ${unit.name}.` });
});

router.delete("/:id", requireRole("admin"), async (req, res) => {
  const cohort = await findCohort(req.params.id);
  if (await Trainee.exists({ cohort: cohort._id })) {
    throw new ApiError(400, "This cohort has trainees. Move them to another cohort first, or mark this one as finished.");
  }
  if (await Attempt.exists({ cohort: cohort._id })) {
    throw new ApiError(400, "Trainees were assessed in this cohort, so it cannot be deleted. Mark it as finished instead.");
  }
  if (await Evidence.exists({ cohort: cohort._id })) {
    throw new ApiError(400, "Trainees gave evidence in this cohort, so it cannot be deleted. Mark it as finished instead.");
  }
  if (await Entry.exists({ cohort: cohort._id })) {
    throw new ApiError(400, "Trainees were registered with CDACC from this cohort, so it cannot be deleted. Mark it as finished instead.");
  }
  if (await Invoice.exists({ cohort: cohort._id })) {
    throw new ApiError(400, "Trainees were billed in this cohort, so it cannot be deleted. Mark it as finished instead.");
  }
  if (await Register.exists({ cohort: cohort._id })) {
    throw new ApiError(400, "Registers were taken in this cohort, so it cannot be deleted. Mark it as finished instead.");
  }
  if (await Attachment.exists({ cohort: cohort._id })) {
    throw new ApiError(400, "Trainees went on attachment from this cohort, so it cannot be deleted. Mark it as finished instead.");
  }
  if (await StoreMove.exists({ cohort: cohort._id })) {
    throw new ApiError(400, "Things from the store were given out for this cohort, so it cannot be deleted. Mark it as finished instead.");
  }
  const programme = await Programme.findById(cohort.programme);
  await Lesson.deleteMany({ cohort: cohort._id });
  await UnitTrainer.deleteMany({ cohort: cohort._id });
  await Verification.deleteMany({ cohort: cohort._id });
  await ProgressionRun.deleteMany({ cohort: cohort._id });
  await cohort.deleteOne();
  const name = cohortName(cohort, programme?.code ?? "");
  res.locals.auditLabel = name;
  res.json({ message: `${name} deleted.` });
});

export default router;
