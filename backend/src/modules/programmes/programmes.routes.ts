// Programmes (courses). Admins manage them; staff can view them.
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { FeeStructure } from "../fees/feeStructure.model.js";
import { Application } from "../applications/application.model.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { Department } from "./department.model.js";
import { Media } from "../site/media.model.js";
import { MAX_MODULES, PROGRAMME_TYPES, Programme } from "./programme.model.js";
import { Unit, unitView, unitsOf } from "./unit.model.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "staff"));

const programmeSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the programme's name"),
    code: z.string().trim().min(2, "Enter a short code, e.g. ICT6").max(20, "The code can be at most 20 characters"),
    departmentId: z.string().min(1, "Pick a department"),
    type: z.enum(PROGRAMME_TYPES),
    level: z.number().int().min(1).max(10).optional(),
    durationMonths: z.number().int("Enter whole months").min(1).max(120).optional(),
    modules: z.array(z.string().trim().max(100)).min(1, "A programme has at least one module").max(MAX_MODULES),
    isActive: z.boolean(),
    // The website part. What a form leaves out stays as it was.
    onWebsite: z.boolean().optional(),
    description: z.string().trim().max(350, "Keep the description under 350 characters").optional(),
    picture: z.string().regex(/^(media:[a-f0-9]{24})?$/, "Pick a picture from the uploaded files").optional(),
  })
  .refine((data) => data.type === "short" || data.level, { message: "Pick the CDACC level", path: ["level"] });

type ProgrammeInput = z.infer<typeof programmeSchema>;

type ProgrammeRecord = {
  _id: unknown;
  name: string;
  code: string;
  department: { _id: unknown; name: string } | null;
  type: string;
  level?: number | null;
  durationMonths?: number | null;
  modules: string[];
  isActive: boolean;
  onWebsite?: boolean | null;
  description?: string | null;
  picture?: string | null;
};

function programmeView(p: ProgrammeRecord) {
  return {
    id: String(p._id),
    name: p.name,
    code: p.code,
    departmentId: p.department ? String(p.department._id) : "",
    departmentName: p.department?.name ?? "",
    type: p.type,
    level: p.level ?? undefined,
    durationMonths: p.durationMonths ?? undefined,
    modules: p.modules,
    isActive: p.isActive,
    onWebsite: p.onWebsite !== false,
    description: p.description ?? "",
    picture: p.picture ?? "",
  };
}

async function findProgramme(id: unknown) {
  const programme = await Programme.findById(id).catch(() => null);
  if (!programme) throw new ApiError(404, "Programme not found.");
  return programme;
}

async function checkCodeFree(code: string, exceptId?: string) {
  const existing = await Programme.findOne({ code: code.toUpperCase() });
  if (existing && existing.id !== exceptId) {
    throw new ApiError(409, `The code ${existing.code} is already used by ${existing.name}.`);
  }
}

// What is saved, from what the form sent.
async function fieldsFrom(data: ProgrammeInput) {
  const department = await Department.findById(data.departmentId).catch(() => null);
  if (!department) throw new ApiError(400, "That department no longer exists.");
  if (data.picture && !(await Media.exists({ _id: data.picture.slice(6), mimeType: /^image\// }))) {
    throw new ApiError(400, "That picture is no longer in the uploaded files.");
  }
  return {
    name: data.name,
    code: data.code,
    department: department._id,
    type: data.type,
    level: data.type === "cdacc" ? data.level : undefined,
    durationMonths: data.durationMonths,
    modules: data.modules,
    isActive: data.isActive,
    ...(data.onWebsite !== undefined && { onWebsite: data.onWebsite }),
    ...(data.description !== undefined && { description: data.description }),
    ...(data.picture !== undefined && { picture: data.picture }),
  };
}

// GET /api/programmes — A–Z, with how many units and running cohorts each has.
router.get("/", async (_req, res) => {
  type Count = { _id: unknown; count: number };
  const [programmes, units, cohorts] = await Promise.all([
    Programme.find().sort({ name: 1 }).populate("department", "name").lean(),
    Unit.aggregate<Count>([{ $group: { _id: "$programme", count: { $sum: 1 } } }]),
    Cohort.aggregate<Count>([{ $match: { isActive: true } }, { $group: { _id: "$programme", count: { $sum: 1 } } }]),
  ]);
  const unitCount = new Map(units.map((c) => [String(c._id), c.count]));
  const cohortCount = new Map(cohorts.map((c) => [String(c._id), c.count]));
  res.json({
    programmes: (programmes as unknown as ProgrammeRecord[]).map((p) => ({
      ...programmeView(p),
      unitCount: unitCount.get(String(p._id)) ?? 0,
      cohortCount: cohortCount.get(String(p._id)) ?? 0,
    })),
  });
});

// GET /api/programmes/:id — one programme with its units.
router.get("/:id", async (req, res) => {
  const programme = await findProgramme(req.params.id);
  await programme.populate("department", "name");
  const units = await unitsOf(programme._id);
  res.json({
    programme: programmeView(programme.toObject() as unknown as ProgrammeRecord),
    units: units.map(unitView),
  });
});

router.post("/", requireRole("admin"), async (req, res) => {
  const data = programmeSchema.parse(req.body);
  await checkCodeFree(data.code);
  const programme = await Programme.create(await fieldsFrom(data));
  res.locals.auditLabel = programme.name;
  res.status(201).json({ message: `${programme.name} added.`, id: programme.id });
});

router.patch("/:id", requireRole("admin"), async (req, res) => {
  const data = programmeSchema.parse(req.body);
  const programme = await findProgramme(req.params.id);
  await checkCodeFree(data.code, programme.id);

  // A module can't go while units or cohorts are in it.
  const count = data.modules.length;
  if (await Unit.exists({ programme: programme._id, moduleNumber: { $gt: count } })) {
    throw new ApiError(400, "The last module has units. Move or delete them before removing the module.");
  }
  if (await Cohort.exists({ programme: programme._id, currentModule: { $gt: count } })) {
    throw new ApiError(400, "A cohort is in the last module, so the module cannot be removed.");
  }

  // One at a time, so an emptied level or duration is cleared.
  for (const [key, value] of Object.entries(await fieldsFrom(data))) programme.set(key, value);
  await programme.save();
  res.locals.auditLabel = programme.name;
  res.json({ message: `${programme.name} saved.` });
});

// Deletes a programme, its units and its fees.
router.delete("/:id", requireRole("admin"), async (req, res) => {
  const programme = await findProgramme(req.params.id);
  if (await Cohort.exists({ programme: programme._id })) {
    throw new ApiError(400, "This programme has cohorts, so it cannot be deleted. Mark it as not offered instead.");
  }
  if (await Application.exists({ programme: programme._id })) {
    throw new ApiError(400, "People have applied for this programme, so it cannot be deleted. Mark it as not offered instead.");
  }
  await Unit.deleteMany({ programme: programme._id });
  await FeeStructure.deleteMany({ programme: programme._id });
  await programme.deleteOne();
  res.locals.auditLabel = programme.name;
  res.json({ message: `${programme.name} deleted.` });
});

export default router;
