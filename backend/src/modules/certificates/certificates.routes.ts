// The college's own certificates for its short courses: who can get one, issuing, printing, and
// handing them over. Admins only.
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { sendPdf } from "../../services/pdf.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { personName } from "../assessment/markSheet.js";
import { nextNumber } from "../fees/payment.model.js";
import { Programme } from "../programmes/programme.model.js";
import { unitsOf } from "../programmes/unit.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import { certificatesPdf } from "./certificatePdf.js";
import { CollegeCertificate, type CollegeCertificateRecord } from "./collegeCertificate.model.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

const pastDate = z.iso.date("Enter a valid date").refine((d) => d <= today(), "The date can't be in the future");
const issueSchema = z.object({ traineeIds: z.array(z.string()).min(1, "Tick at least one trainee").max(200), issuedOn: pastDate });
const collectSchema = z.object({ collectedOn: pastDate.or(z.literal("")), collectedBy: z.string().trim().max(100) }); // "" takes it back
const cancelSchema = z.object({ reason: z.string().trim().min(1, "Say why it is cancelled").max(300) });

type Completed = { _id: unknown; status: string; firstName: string; middleName?: string; lastName: string; admissionNo: string; completedOn?: string; cohort?: { programme: unknown } | null };

// Those who have completed a short course and hold no valid certificate for it.
async function withoutCertificate() {
  const programmes = await Programme.find({ type: "short" }).select("name").lean();
  const nameOf = new Map(programmes.map((p) => [String(p._id), p.name]));
  const [trainees, held] = await Promise.all([
    Trainee.find({ status: "completed" }).select("firstName middleName lastName admissionNo status completedOn cohort").sort({ completedOn: -1, firstName: 1, lastName: 1 }).populate("cohort", "programme").lean() as unknown as Promise<Completed[]>,
    CollegeCertificate.find({ cancelled: false }).select("trainee programme").lean(),
  ]);
  const has = new Set(held.map((c) => `${c.trainee} ${c.programme}`));
  return trainees.flatMap((t) => {
    const programmeId = String(t.cohort?.programme ?? "");
    const course = nameOf.get(programmeId);
    if (!course || has.has(`${t._id} ${programmeId}`)) return [];
    return { traineeId: String(t._id), name: personName(t), admissionNo: t.admissionNo, programmeId, course, completedOn: t.completedOn };
  });
}

const view = (c: CollegeCertificateRecord) => ({
  id: String(c._id),
  number: c.number,
  traineeId: String(c.trainee),
  name: c.name,
  admissionNo: c.admissionNo,
  course: c.course,
  completedOn: c.completedOn,
  issuedOn: c.issuedOn,
  collectedOn: c.collectedOn,
  collectedBy: c.collectedBy,
  cancelled: c.cancelled,
  cancelReason: c.cancelReason,
});

router.get("/", async (_req, res) => {
  const [ready, issued] = await Promise.all([withoutCertificate(), CollegeCertificate.find().sort({ number: -1 }).lean() as unknown as Promise<CollegeCertificateRecord[]>]);
  res.json({ today: today(), ready, issued: issued.map(view) });
});

router.post("/", async (req, res) => {
  const { traineeIds, issuedOn } = issueSchema.parse(req.body);
  const wanted = new Set(traineeIds);
  const picked = (await withoutCertificate()).filter((t) => wanted.has(t.traineeId)).reverse(); // the first to complete gets the lowest number
  if (picked.length !== wanted.size) throw new ApiError(409, "Some of these can no longer get a certificate. Reload the page and look again.");
  const undated = picked.find((t) => !t.completedOn);
  if (undated) throw new ApiError(400, `Enter the day ${undated.name} completed on her record first.`);
  const early = picked.find((t) => t.completedOn! > issuedOn);
  if (early) throw new ApiError(400, `${early.name} completed after that date.`);

  const unitNames = new Map<string, string[]>();
  for (const id of new Set(picked.map((t) => t.programmeId))) unitNames.set(id, (await unitsOf(id)).map((u) => u.name));
  const ids: string[] = [];
  for (const { traineeId, programmeId, name, admissionNo, course, completedOn } of picked) {
    try {
      const made = await CollegeCertificate.create({ number: `PLV-C-${await nextNumber("certificate")}`, trainee: traineeId, programme: programmeId, name, admissionNo, course, units: unitNames.get(programmeId), completedOn, issuedOn } as Record<string, unknown>);
      ids.push(String(made._id));
    } catch (err) {
      // Another admin issued hers a moment ago. The others still get theirs.
      if ((err as { code?: number }).code !== 11000) throw err;
    }
  }
  const count = `${ids.length} ${ids.length === 1 ? "certificate" : "certificates"}`;
  res.locals.auditLabel = count;
  res.status(201).json({ message: `${count} issued.`, ids });
});

// GET /api/certificates/print.pdf?ids=a,b — cancelled ones can't be printed.
router.get("/print.pdf", async (req, res) => {
  const ids = String(req.query.ids ?? "").split(",").filter(Boolean).slice(0, 200);
  const found = (await CollegeCertificate.find({ _id: { $in: ids }, cancelled: false }).sort({ number: 1 }).lean().catch(() => [])) as unknown as CollegeCertificateRecord[];
  if (found.length === 0) throw new ApiError(404, "Certificate not found, or it is cancelled.");
  sendPdf(res, await certificatesPdf(found), found.length === 1 ? `Certificate ${found[0].number}` : "Certificates");
});

async function findValid(id: unknown) {
  const certificate = await CollegeCertificate.findById(id).catch(() => null);
  if (!certificate) throw new ApiError(404, "Certificate not found.");
  if (certificate.cancelled) throw new ApiError(400, "This certificate is cancelled.");
  return certificate;
}

router.put("/:id/collected", async (req, res) => {
  const { collectedOn, collectedBy } = collectSchema.parse(req.body);
  const certificate = await findValid(req.params.id);
  if (collectedOn && collectedOn < certificate.issuedOn) throw new ApiError(400, "It can't be collected before it was issued.");
  certificate.set("collectedOn", collectedOn || undefined);
  certificate.set("collectedBy", (collectedOn && collectedBy) || undefined);
  await certificate.save();
  res.locals.auditLabel = `${certificate.number}, ${certificate.name}`;
  res.json({ message: collectedOn ? `${certificate.number} was collected.` : `${certificate.number} is waiting to be collected again.` });
});

router.post("/:id/cancel", async (req, res) => {
  const { reason } = cancelSchema.parse(req.body);
  const certificate = await findValid(req.params.id);
  certificate.cancelled = true;
  certificate.cancelReason = reason;
  await certificate.save();
  res.locals.auditLabel = `${certificate.number}, ${certificate.name}`;
  res.json({ message: `${certificate.number} is cancelled. ${certificate.name} can be given a new one.` });
});

export default router;
