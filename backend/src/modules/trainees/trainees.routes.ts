// Trainee records. Admins manage them and staff can view them; a trainee sees her own record, and a
// guardian those of the trainees they are linked to.
import express, { Router } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { looksLike } from "../../utils/fileTypes.js";
import { Application } from "../applications/application.model.js";
import { Attempt } from "../assessment/attempt.model.js";
import { Attachment } from "../attachments/attachment.model.js";
import { Register } from "../attendance/register.model.js";
import { emailPasswordLink } from "../auth/passwordLink.js";
import { Certificate } from "../cdacc/certificate.model.js";
import { Entry } from "../cdacc/entry.model.js";
import { CollegeCertificate, holdsCertificate } from "../certificates/collegeCertificate.model.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { Invoice } from "../fees/invoice.model.js";
import { Payment } from "../fees/payment.model.js";
import { FollowUp } from "../graduates/followUp.model.js";
import { Evidence } from "../portfolio/evidence.model.js";
import { Verification } from "../portfolio/verification.model.js";
import { ProgressionRun } from "../progression/progressionRun.model.js";
import { User, type UserDoc } from "../users/user.model.js";
import {
  DISABILITY,
  ID_TYPES,
  KCSE_GRADES,
  TRAINEE_STATUSES,
  Trainee,
  hasLeft,
  traineeLabel,
  traineePopulate,
  traineeView,
  type TraineeRecord,
} from "./trainee.model.js";
import { importTrainees } from "./traineeImport.js";
import { createLogin, emailTaken, linkExistingLogin } from "./traineeLogin.js";
import { MAX_PHOTO_BYTES, TraineePhoto, setTraineePhoto } from "./traineePhoto.model.js";

const router = Router();
router.use(requireAuth);

const optionalText = (max: number) => z.string().trim().max(max, `At most ${max} characters`);

// The whole form is sent each time. "" means empty.
const traineeSchema = z
  .object({
    admissionNo: z.string().trim().min(1, "Enter the admission number").max(40),
    firstName: z.string().trim().min(1, "Enter the first name").max(60),
    middleName: optionalText(60),
    lastName: z.string().trim().min(1, "Enter the last name").max(60),
    dateOfBirth: z.iso.date("Enter a valid date of birth").or(z.literal("")),
    idType: z.enum(ID_TYPES).or(z.literal("")),
    idNumber: optionalText(40),
    kcseGrade: z.enum(KCSE_GRADES).or(z.literal("")),
    phone: optionalText(30),
    email: z.email("Enter a valid email address").or(z.literal("")),
    cohortId: z.string(),
    admissionDate: z.iso.date("Enter a valid admission date").or(z.literal("")),
    cdaccRegNo: optionalText(40),
    status: z.enum(TRAINEE_STATUSES),
    completedOn: z.iso.date("Enter a valid completion date").or(z.literal("")).optional(), // left out means no change
    leftOn: z.iso.date("Enter a valid leaving date").or(z.literal("")).optional(),
    disability: z.enum(DISABILITY).or(z.literal("")).optional(),
    statusNote: optionalText(300),
    contactName: optionalText(100),
    contactPhone: optionalText(30),
    sponsor: optionalText(100),
  })
  .refine((data) => !data.dateOfBirth || data.dateOfBirth < today(), {
    message: "The date of birth must be in the past",
    path: ["dateOfBirth"],
  })
  .refine((data) => !data.completedOn || data.completedOn <= today(), { message: "The completion date can't be in the future", path: ["completedOn"] })
  .refine((data) => !data.leftOn || data.leftOn <= today(), { message: "The leaving date can't be in the future", path: ["leftOn"] })
  .refine((data) => !data.idNumber || data.idType, { message: "Pick what kind of ID the number is from", path: ["idType"] });

const importSchema = z.object({
  csv: z.string().min(1, "Choose a CSV file"),
  createLogins: z.boolean(),
  dryRun: z.boolean(),
});

const guardianSchema = z.object({
  email: z.email("Enter the guardian's email address"),
  // Only needed when the guardian has no account yet
  firstName: z.string().trim(),
  lastName: z.string().trim(),
  phone: optionalText(30),
});

async function findTrainee(id: unknown) {
  const trainee = await Trainee.findById(id).catch(() => null);
  if (!trainee) throw new ApiError(404, "Trainee not found.");
  return trainee;
}

async function loadView(id: unknown, user: UserDoc) {
  const record = (await Trainee.findById(id).populate(traineePopulate).lean().catch(() => null)) as unknown as TraineeRecord | null;
  if (!record) throw new ApiError(404, "Trainee not found.");
  return traineeView(record, user.role === "admin" ? "admin" : "other");
}

async function checkAdmissionNoFree(admissionNo: string, exceptId?: string) {
  const existing = await Trainee.findOne({ admissionNo: admissionNo.toUpperCase() });
  if (existing && existing.id !== exceptId) {
    throw new ApiError(409, `Admission number ${existing.admissionNo} is already used by ${existing.firstName} ${existing.lastName}.`);
  }
}

// What is saved, from what the form sent. Empty texts become undefined, which removes the field.
async function fieldsFrom(data: z.infer<typeof traineeSchema>, before?: { status: string; completedOn?: string | null; leftOn?: string | null }) {
  const { cohortId, status, completedOn, leftOn, ...texts } = data;
  if (!texts.idNumber) texts.idType = "";
  const fields: Record<string, unknown> = { status, cohort: undefined };
  for (const [key, value] of Object.entries(texts)) fields[key] = value || undefined;
  // The day she completed: as typed, or today when she has only just been marked as completed.
  if (status === "completed") fields.completedOn = completedOn || (before?.status === "completed" ? before.completedOn : today()) || undefined;
  else fields.completedOn = undefined;
  // The day she left, in the same way.
  if (status === "withdrawn") fields.leftOn = leftOn || (before?.status === "withdrawn" ? before.leftOn : today()) || undefined;
  else fields.leftOn = undefined;
  if (cohortId) {
    const cohort = await Cohort.findById(cohortId).catch(() => null);
    if (!cohort) throw new ApiError(400, "That cohort no longer exists.");
    fields.cohort = cohort._id;
  }
  return fields;
}

// GET /api/trainees/mine — a trainee's own record, or a guardian's trainees.
router.get("/mine", requireRole("trainee", "guardian"), async (req, res) => {
  const isTrainee = req.user!.role === "trainee";
  const filter = isTrainee ? { user: req.user!._id } : { guardians: req.user!._id };
  const records = (await Trainee.find(filter as Record<string, unknown>)
    .sort({ firstName: 1 })
    .populate(traineePopulate)
    .lean()) as unknown as TraineeRecord[];
  res.json({
    trainees: records.map((record) => {
      const view = traineeView(record, isTrainee ? "self" : "other");
      // Another guardian's contacts are not this guardian's business.
      return isTrainee ? view : { ...view, guardians: [] };
    }),
  });
});

// GET /api/trainees?cohortId=...&status=active&search=jane — cohortId "none" is those not placed yet.
router.get("/", requireRole("admin", "staff"), async (req, res) => {
  const { cohortId, status, search } = req.query;
  const filter: Record<string, unknown> = {};
  if (typeof cohortId === "string" && cohortId) filter.cohort = cohortId === "none" ? null : cohortId;
  if (typeof status === "string" && status) filter.status = status;

  // Every word typed must match a name or the admission number, so "jane wanjiru" works.
  if (typeof search === "string" && search.trim()) {
    filter.$and = search
      .trim()
      .split(/\s+/)
      .map((word) => {
        const pattern = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        return { $or: [{ firstName: pattern }, { middleName: pattern }, { lastName: pattern }, { admissionNo: pattern }] };
      });
  }

  const records = (await Trainee.find(filter)
    .sort({ firstName: 1, lastName: 1 })
    .populate(traineePopulate)
    .lean()
    .catch(() => [])) as unknown as TraineeRecord[]; // e.g. a made-up cohort id
  const viewer = req.user!.role === "admin" ? "admin" : "other";
  res.json({ trainees: records.map((record) => traineeView(record, viewer)) });
});

// GET /api/trainees/photos/:photoId — staff see every photo; a trainee and her guardians see hers.
router.get("/photos/:photoId", async (req, res) => {
  const photo = await TraineePhoto.findById(req.params.photoId).catch(() => null);
  if (!photo) throw new ApiError(404, "Photo not found.");
  const user = req.user!;
  if (user.role !== "admin" && user.role !== "staff") {
    const own = { _id: photo.trainee, $or: [{ user: user._id }, { guardians: user._id }] } as Record<string, unknown>;
    if (!(await Trainee.exists(own))) throw new ApiError(404, "Photo not found.");
  }
  res.set("Cache-Control", "private, max-age=86400");
  res.type("image/jpeg").send(photo.data);
});

router.get("/:id", requireRole("admin", "staff"), async (req, res) => {
  res.json({ trainee: await loadView(req.params.id, req.user!) });
});

router.post("/", requireRole("admin"), async (req, res) => {
  const data = traineeSchema.parse(req.body);
  await checkAdmissionNoFree(data.admissionNo);
  const trainee = await Trainee.create(await fieldsFrom(data));
  const linked = await linkExistingLogin(trainee);
  res.locals.auditLabel = traineeLabel(trainee);
  res.status(201).json({
    id: trainee.id,
    message: linked ? "Trainee added, and joined to the login that already had this admission number." : "Trainee added.",
  });
});

// POST /api/trainees/import — with dryRun, only says what would happen.
router.post("/import", requireRole("admin"), async (req, res) => {
  const { csv, createLogins, dryRun } = importSchema.parse(req.body);
  const result = await importTrainees(csv, createLogins, dryRun);
  res.locals.auditLabel = `${result.summary.create} trainees`;
  res.set("Cache-Control", "no-store"); // it holds the new passwords
  res.json(result);
});

router.patch("/:id", requireRole("admin"), async (req, res) => {
  const data = traineeSchema.parse(req.body);
  const trainee = await findTrainee(req.params.id);
  await checkAdmissionNoFree(data.admissionNo, trainee.id);
  if (trainee.status === "completed" && data.status !== "completed" && (await holdsCertificate([trainee._id]))) {
    throw new ApiError(400, "She has a short-course certificate, so she stays completed. Cancel the certificate first.");
  }
  const fields = await fieldsFrom(data, trainee);

  const user = trainee.user ? await User.findById(trainee.user) : null;
  const wasOut = hasLeft(trainee.status);
  const isOut = hasLeft(data.status);
  let message = "Changes saved.";
  if (user) {
    // Her login follows the record. Check it can before saving either.
    const other = await User.findOne({ admissionNo: data.admissionNo.toUpperCase(), _id: { $ne: user._id } });
    if (other) throw new ApiError(409, "Another login already uses this admission number. Check the Users page.");
    const email = data.email.toLowerCase();
    if (email !== (trainee.email ?? "")) {
      if (email && (await emailTaken(email, user._id))) {
        throw new ApiError(409, "Another login already uses this email address.");
      }
      user.set("email", email || undefined);
      user.set("emailBouncedAt", undefined);
      user.set("emailBounceReason", undefined);
    }
    user.firstName = data.firstName;
    user.lastName = data.lastName;
    user.admissionNo = data.admissionNo;
    user.set("phone", data.phone || undefined);
    if (wasOut !== isOut) {
      user.isActive = !isOut;
      message = isOut ? "Changes saved. Her login is switched off." : "Changes saved. Her login is switched on again.";
    }
  }

  for (const [key, value] of Object.entries(fields)) trainee.set(key, value); // one at a time, so empty ones are cleared
  await trainee.save();
  if (user) await user.save();
  res.locals.auditLabel = traineeLabel(trainee);
  res.json({ message });
});

// For records made by mistake: her login goes too. A trainee who leaves is marked withdrawn instead.
// Later modules that record something against a trainee must stop this too.
router.delete("/:id", requireRole("admin"), async (req, res) => {
  const trainee = await findTrainee(req.params.id);
  if (await Attempt.exists({ trainee: trainee._id })) {
    throw new ApiError(400, "This trainee has assessment marks, so her record cannot be deleted. Set her status to Withdrawn instead.");
  }
  if (await Evidence.exists({ trainee: trainee._id })) {
    throw new ApiError(400, "This trainee has evidence in her portfolio, so her record cannot be deleted. Set her status to Withdrawn instead.");
  }
  if ((await Entry.exists({ trainee: trainee._id })) || (await Certificate.exists({ trainee: trainee._id }))) {
    throw new ApiError(400, "This trainee has a CDACC registration or certificate, so her record cannot be deleted. Set her status to Withdrawn instead.");
  }
  if (await CollegeCertificate.exists({ trainee: trainee._id })) {
    throw new ApiError(400, "This trainee was given a short-course certificate, so her record cannot be deleted.");
  }
  if ((await Invoice.exists({ trainee: trainee._id })) || (await Payment.exists({ trainee: trainee._id }))) {
    throw new ApiError(400, "This trainee has fee invoices or payments, so her record cannot be deleted. Set her status to Withdrawn instead.");
  }
  if (await Register.exists({ "records.trainee": trainee._id })) {
    throw new ApiError(400, "This trainee is on attendance registers, so her record cannot be deleted. Set her status to Withdrawn instead.");
  }
  if (await Attachment.exists({ trainee: trainee._id })) {
    throw new ApiError(400, "This trainee has an industrial attachment, so her record cannot be deleted. Set her status to Withdrawn instead.");
  }
  if (await FollowUp.exists({ trainee: trainee._id })) {
    throw new ApiError(400, "This graduate has been followed up, so her record cannot be deleted.");
  }
  await Verification.deleteMany({ trainee: trainee._id });
  await TraineePhoto.deleteMany({ trainee: trainee._id });
  await ProgressionRun.updateMany({ "entries.trainee": trainee._id }, { $pull: { entries: { trainee: trainee._id } } });
  if (trainee.user) await User.deleteOne({ _id: trainee.user, role: "trainee" });
  // An admission undone: her application can be decided again.
  await Application.updateMany({ trainee: trainee._id }, { $set: { status: "new" }, $unset: { trainee: 1, decidedAt: 1 } });
  await trainee.deleteOne();
  res.locals.auditLabel = traineeLabel(trainee);
  res.json({ message: `${traineeLabel(trainee)} deleted.` });
});

// POST /api/trainees/:id/login { sendLink } — emails her a link, or returns a temporary password.
router.post("/:id/login", requireRole("admin"), async (req, res) => {
  const { sendLink } = z.object({ sendLink: z.boolean() }).parse(req.body);
  const trainee = await findTrainee(req.params.id);
  res.locals.auditLabel = traineeLabel(trainee);
  if (trainee.user) throw new ApiError(400, "This trainee already has a login.");
  if (hasLeft(trainee.status)) throw new ApiError(400, "This trainee has left, so a login can't be made.");
  if (await linkExistingLogin(trainee)) {
    res.json({ message: "A login with this admission number already existed, so it was joined to the record. Its password has not changed." });
    return;
  }
  if (await User.exists({ admissionNo: trainee.admissionNo })) {
    throw new ApiError(409, "Another login already uses this admission number. Check the Users page.");
  }
  if (sendLink) {
    if (!trainee.email) throw new ApiError(400, "Add her email address first.");
    if (await emailTaken(trainee.email)) {
      throw new ApiError(409, "Another login already uses her email address. Use a temporary password instead.");
    }
  }
  const password = await createLogin(trainee, sendLink);
  res.set("Cache-Control", "no-store");
  res.json({
    password,
    message: password ? "Login created." : `Login created. A link to choose a password was emailed to ${trainee.email}.`,
  });
});

// ---------- Guardians (optional) ----------

// POST /api/trainees/:id/guardians — links the guardian with this email, making their account first
// if they have none.
router.post("/:id/guardians", requireRole("admin"), async (req, res) => {
  const data = guardianSchema.parse(req.body);
  const trainee = await findTrainee(req.params.id);
  res.locals.auditLabel = traineeLabel(trainee);

  let guardian = await User.findOne({ email: data.email.toLowerCase() });
  if (guardian && guardian.role !== "guardian") throw new ApiError(409, "That email address can't be used for a guardian.");
  const isNew = !guardian;
  if (!guardian) {
    if (data.firstName.length < 2 || data.lastName.length < 2) {
      throw new ApiError(400, "This guardian has no account yet, so enter their first and last name too.");
    }
    guardian = await User.create({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone || undefined,
      role: "guardian",
      passwordHash: await bcrypt.hash(randomBytes(24).toString("hex"), 10),
      mustChangePassword: false, // they choose their own from the link
    });
  }
  await Trainee.updateOne({ _id: trainee._id }, { $addToSet: { guardians: guardian._id } });
  if (isNew) await emailPasswordLink(guardian, "welcome");
  const name = `${guardian.firstName} ${guardian.lastName}`;
  res.json({
    message: isNew
      ? `Account made for ${name}. A link to choose a password was emailed to ${guardian.email}.`
      : `${name} already had an account, and is now linked.`,
  });
});

// Unlinks a guardian. Their account stays.
router.delete("/:id/guardians/:guardianId", requireRole("admin"), async (req, res) => {
  const trainee = await findTrainee(req.params.id);
  trainee.guardians = trainee.guardians.filter((id) => String(id) !== req.params.guardianId);
  await trainee.save();
  res.locals.auditLabel = traineeLabel(trainee);
  res.json({ message: "Guardian unlinked." });
});

// ---------- Photo ----------

// Admins, and the trainee herself.
async function findForPhoto(id: unknown, user: UserDoc) {
  const trainee = await findTrainee(id);
  const isHers = user.role === "trainee" && String(trainee.user) === user.id;
  if (user.role !== "admin" && !isHers) throw new ApiError(403, "You can't change this photo.");
  return trainee;
}

router.post("/:id/photo", express.raw({ type: "image/jpeg", limit: MAX_PHOTO_BYTES }), async (req, res) => {
  const trainee = await findForPhoto(req.params.id, req.user!);
  if (!Buffer.isBuffer(req.body) || !looksLike("image/jpeg", req.body)) throw new ApiError(400, "Upload the photo as a JPG.");
  const photo = await setTraineePhoto(trainee._id, req.body);
  res.locals.auditLabel = traineeLabel(trainee);
  res.json({ photo });
});

router.delete("/:id/photo", async (req, res) => {
  const trainee = await findForPhoto(req.params.id, req.user!);
  await setTraineePhoto(trainee._id, null);
  res.locals.auditLabel = traineeLabel(trainee);
  res.json({ message: "Photo removed." });
});

export default router;
