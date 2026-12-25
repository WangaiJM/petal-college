// Units of competency: add, edit, delete, and import from a CSV file. Admins only.
// Units are read with their programme: GET /api/programmes/:id.
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { Attempt } from "../assessment/attempt.model.js";
import { Register } from "../attendance/register.model.js";
import { Entry } from "../cdacc/entry.model.js";
import { UnitTrainer } from "../cohorts/unitTrainer.model.js";
import { Evidence } from "../portfolio/evidence.model.js";
import { Verification } from "../portfolio/verification.model.js";
import { Lesson } from "../timetable/lesson.model.js";
import { Programme } from "./programme.model.js";
import { UNIT_KINDS, Unit } from "./unit.model.js";
import { importUnits } from "./unitImport.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

const unitSchema = z.object({
  code: z.string().trim().min(1, "Enter the unit code").max(40, "The code can be at most 40 characters"),
  name: z.string().trim().min(2, "Enter the unit's name"),
  kind: z.enum(UNIT_KINDS),
  moduleNumber: z.number().int().min(1),
  hours: z.number().int("Enter whole hours").min(1).max(5000).optional(),
});

const newUnitSchema = unitSchema.extend({ programmeId: z.string().min(1, "Pick a programme") });

const importSchema = z.object({
  csv: z.string().min(1, "Choose a CSV file"),
  dryRun: z.boolean(),
});

async function findUnit(id: unknown) {
  const unit = await Unit.findById(id).catch(() => null);
  if (!unit) throw new ApiError(404, "Unit not found.");
  return unit;
}

// The module must exist in the programme, and the code must be free in it.
async function checkUnit(programmeId: unknown, data: z.infer<typeof unitSchema>, exceptId?: string) {
  const programme = await Programme.findById(programmeId).catch(() => null);
  if (!programme) throw new ApiError(400, "That programme no longer exists.");
  if (data.moduleNumber > programme.modules.length) {
    throw new ApiError(400, `${programme.name} has no module ${data.moduleNumber}.`);
  }
  const existing = await Unit.findOne({ programme: programme._id, code: data.code.toUpperCase() });
  if (existing && existing.id !== exceptId) {
    throw new ApiError(409, `The code ${existing.code} is already used by ${existing.name}.`);
  }
  return programme;
}

router.post("/", async (req, res) => {
  const { programmeId, ...data } = newUnitSchema.parse(req.body);
  const programme = await checkUnit(programmeId, data);
  const unit = await Unit.create({ ...data, programme: programme._id });
  res.locals.auditLabel = `${programme.code}: ${unit.name}`;
  res.status(201).json({ message: `${unit.name} added.`, id: unit.id });
});

// POST /api/units/import — with dryRun, only says what would happen.
router.post("/import", async (req, res) => {
  const { csv, dryRun } = importSchema.parse(req.body);
  const result = await importUnits(csv, dryRun);
  res.locals.auditLabel = `${result.summary.create} units`;
  res.json(result);
});

router.patch("/:id", async (req, res) => {
  const data = unitSchema.parse(req.body);
  const unit = await findUnit(req.params.id);
  const programme = await checkUnit(unit.programme, data, unit.id);
  unit.code = data.code;
  unit.name = data.name;
  unit.kind = data.kind;
  unit.moduleNumber = data.moduleNumber;
  unit.set("hours", data.hours);
  await unit.save();
  res.locals.auditLabel = `${programme.code}: ${unit.name}`;
  res.json({ message: `${unit.name} saved.` });
});

// Later modules that record something against a unit must stop this too.
router.delete("/:id", async (req, res) => {
  const unit = await findUnit(req.params.id);
  if (await Attempt.exists({ unit: unit._id })) throw new ApiError(400, `${unit.name} has marks, so it cannot be deleted.`);
  if (await Evidence.exists({ unit: unit._id })) throw new ApiError(400, `${unit.name} has evidence, so it cannot be deleted.`);
  if (await Entry.exists({ unit: unit._id })) throw new ApiError(400, `Trainees are entered with CDACC for ${unit.name}, so it cannot be deleted.`);
  if (await Register.exists({ unit: unit._id })) throw new ApiError(400, `Registers were taken for ${unit.name}, so it cannot be deleted.`);
  await Lesson.deleteMany({ unit: unit._id });
  await UnitTrainer.deleteMany({ unit: unit._id });
  await Verification.deleteMany({ unit: unit._id });
  await unit.deleteOne();
  res.locals.auditLabel = unit.name;
  res.json({ message: `${unit.name} deleted.` });
});

export default router;
