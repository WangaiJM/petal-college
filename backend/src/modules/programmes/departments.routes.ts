// Departments. Admins manage them; staff can view the list.
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { Department } from "./department.model.js";
import { Programme } from "./programme.model.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "staff"));

const departmentSchema = z.object({
  name: z.string().trim().min(2, "Enter the department's name"),
});

async function findDepartment(id: unknown) {
  const department = await Department.findById(id).catch(() => null);
  if (!department) throw new ApiError(404, "Department not found.");
  return department;
}

// Same name already used by another department? (Capitals ignored.)
async function checkNameFree(name: string, exceptId?: string) {
  const existing = await Department.findOne({ name }).collation({ locale: "en", strength: 2 });
  if (existing && existing.id !== exceptId) {
    throw new ApiError(409, `There is already a department called ${existing.name}.`);
  }
}

// GET /api/departments — A–Z, with how many programmes each has.
router.get("/", async (_req, res) => {
  const [departments, counts] = await Promise.all([
    Department.find().sort({ name: 1 }).collation({ locale: "en", strength: 2 }).lean(),
    Programme.aggregate<{ _id: unknown; count: number }>([{ $group: { _id: "$department", count: { $sum: 1 } } }]),
  ]);
  const countById = new Map(counts.map((c) => [String(c._id), c.count]));
  res.json({
    departments: departments.map((d) => ({
      id: String(d._id),
      name: d.name,
      programmeCount: countById.get(String(d._id)) ?? 0,
    })),
  });
});

router.post("/", requireRole("admin"), async (req, res) => {
  const { name } = departmentSchema.parse(req.body);
  await checkNameFree(name);
  const department = await Department.create({ name });
  res.locals.auditLabel = department.name;
  res.status(201).json({ message: `${department.name} added.`, id: department.id });
});

router.patch("/:id", requireRole("admin"), async (req, res) => {
  const { name } = departmentSchema.parse(req.body);
  const department = await findDepartment(req.params.id);
  await checkNameFree(name, department.id);
  department.name = name;
  await department.save();
  res.locals.auditLabel = department.name;
  res.json({ message: `${department.name} saved.` });
});

router.delete("/:id", requireRole("admin"), async (req, res) => {
  const department = await findDepartment(req.params.id);
  if (await Programme.exists({ department: department._id })) {
    throw new ApiError(400, "This department has programmes. Move them to another department first.");
  }
  await department.deleteOne();
  res.locals.auditLabel = department.name;
  res.json({ message: `${department.name} deleted.` });
});

export default router;
