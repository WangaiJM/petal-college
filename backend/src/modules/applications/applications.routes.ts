// Applications to join the college. The form on the website and the applicant's own page need no
// login; the rest is for the office.
//
// Admins read and decide. The bursar only sees who applied for what, and records the fee.
import express, { Router } from "express";
import { randomBytes } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { Types } from "mongoose";
import { z } from "zod";
import { requireAuth, requireFinance, requireRole } from "../../middleware/auth.js";
import { sendPdf } from "../../services/pdf.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { kes } from "../fees/money.js";
import { Payment, PAYMENT_METHODS, checkReference, createPayment, methodNames } from "../fees/payment.model.js";
import { Programme } from "../programmes/programme.model.js";
import { ID_TYPES, KCSE_GRADES, Trainee, traineeLabel } from "../trainees/trainee.model.js";
import { createLogin, emailTaken, linkExistingLogin } from "../trainees/traineeLogin.js";
import { User } from "../users/user.model.js";
import { APPLICATION_STATUSES, Application, applicationLabel, isOpen, nextApplicationNumber, type ApplicationDoc } from "./application.model.js";
import { emailApplicant, emailOffice } from "./applicationEmails.js";
import { admissionLetter, applicantView, intakeOf, officeView, rowView } from "./applicationViews.js";
import { ApplicationDocument, ApplicationFile, DOCUMENT_KINDS, DOCUMENT_TYPES, MAX_PDF_BYTES, deleteDocuments, saveDocument, spaceUsed } from "./document.model.js";
import { intakeName, openIntakes, sameIntake } from "./intakes.js";
import { ApplicationSettings, loadSettings } from "./settings.model.js";

const router = Router();

const text = (max: number) => z.string().trim().max(max, `At most ${max} characters`);
const needed = (max: number, message: string) => text(max).min(1, message);
const phone = (message: string) => z.string().trim().regex(/^\+?[\d\s().-]{7,20}$/, message);

// Same rules as the form (frontend/src/pages/Apply/ApplyForm.tsx).
const applySchema = z.object({
  programmeId: z.string().min(1, "Pick a course"),
  intake: z.object({ month: z.number(), year: z.number() }),
  firstName: needed(60, "Enter your first name"),
  middleName: text(60),
  lastName: needed(60, "Enter your last name"),
  dateOfBirth: z.iso.date("Enter your date of birth").refine((d) => d > "1930-01-01" && Number(today().slice(0, 4)) - Number(d.slice(0, 4)) >= 10, "Check your date of birth"),
  idType: z.enum(ID_TYPES),
  idNumber: needed(40, "Enter your ID or birth certificate number"),
  phone: phone("Enter a valid phone number"),
  email: z.email("Enter a valid email address").max(254).or(z.literal("")),
  kcseGrade: z.enum(KCSE_GRADES).or(z.literal("")),
  otherQualification: text(200),
  contactName: needed(100, "Enter the name of a parent, guardian or other contact"),
  contactPhone: phone("Enter a valid phone number for your contact"),
  sponsor: text(100),
  comment: text(1000),
  consent: z.literal(true, "Please agree to the college using these details"),
});

const uploadSchema = z.object({ kind: z.enum(DOCUMENT_KINDS), name: needed(150, "The file needs a name") });
const settingsSchema = z.object({
  open: z.boolean(),
  feeAmount: z.number("Enter the fee").int("The fee is in whole shillings").min(0).max(1_000_000),
  howToPay: text(500),
  letterText: text(2000),
  limitMb: z.number("Enter the space").int().min(1).max(1_000_000),
});
const feeSchema = z.object({
  amount: z.number("Enter the amount").int("Amounts are whole shillings").min(1, "Enter the amount").max(1_000_000),
  method: z.enum(PAYMENT_METHODS),
  reference: text(40),
  date: z.iso.date("Enter the day it was paid").refine((d) => d <= today(), "The day it was paid can't be in the future"),
});
const messageSchema = z.object({ message: needed(1000, "Write a message") });
const admitSchema = z.object({
  admissionNo: needed(40, "Enter the admission number"),
  cohortId: z.string(), // "" means not placed yet
  reportOn: z.iso.date("Enter the day she should report"),
  createLogin: z.boolean(),
});

const readFile = express.raw({ type: DOCUMENT_TYPES, limit: MAX_PDF_BYTES + 1024 });

// ---------- Public ----------

// Generous, because one cyber café or school may send many. Documents are limited by space as well.
const applyLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, message: { error: "Many applications have come from this connection. Please try again in an hour, or call the college." } });
const fileLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 100, message: { error: "Many files have come from this connection. Please try again in an hour." } });

// GET /api/applications/form — what the form offers.
router.get("/form", async (_req, res) => {
  const { open, feeAmount } = await loadSettings();
  const programmes = open ? await Programme.find({ isActive: true }).sort({ name: 1 }).select("name") : [];
  res.json({
    open,
    feeAmount,
    programmes: programmes.map((p) => ({ id: p.id as string, name: p.name })),
    intakes: openIntakes(today()).map((i) => ({ ...i, name: intakeName(i) })),
  });
});

router.post("/", applyLimiter, async (req, res) => {
  const { programmeId, intake, consent: _consent, ...data } = applySchema.parse(req.body);
  const { open } = await loadSettings();
  if (!open) throw new ApiError(400, "Online applications are closed right now. Please call or visit the college.");
  const programme = await Programme.findOne({ _id: programmeId, isActive: true }).catch(() => null);
  if (!programme) throw new ApiError(400, "That course is not offered right now. Pick another one.");
  if (!openIntakes(today()).some((i) => sameIntake(i, intake))) throw new ApiError(400, "That intake is not open. Pick another one.");

  const fields = Object.fromEntries(Object.entries(data).filter(([, value]) => value !== "")); // empty boxes are left out
  const application = await Application.create({
    ...fields,
    number: await nextApplicationNumber(),
    key: randomBytes(24).toString("base64url"),
    programme: programme._id,
    intakeMonth: intake.month,
    intakeYear: intake.year,
    consentAt: new Date(),
  } as Record<string, unknown>);
  const a = application as unknown as ApplicationDoc;
  await Promise.all([
    emailOffice(a, programme.name, intakeOf(a)),
    emailApplicant(a, "We received your application", [
      `Thank you for applying to Petal Ladies VTC for ${programme.name}, ${intakeOf(a)} intake. Your application number is ${a.number}.`,
      "Use the button below to add your documents and to follow your application. The link is private: only share it with people you trust.",
    ]),
  ]);
  res.set("Cache-Control", "no-store");
  res.status(201).json({ key: a.key });
});

// Her key comes in a header, not in the address, so it isn't written in the server's logs.
async function findMine(req: express.Request) {
  const key = req.get("x-application-key");
  const application = key ? await Application.findOne({ key }) : null;
  if (!application) throw new ApiError(404, "This link does not work. Check that you copied all of it, or call the college.");
  return application;
}
function checkOpen(a: ApplicationDoc) {
  if (!isOpen(a.status)) throw new ApiError(400, "This application has been decided, so its documents can't be changed.");
}

router.get("/mine", async (req, res) => {
  const application = await findMine(req);
  res.set("Cache-Control", "no-store");
  res.json(await applicantView(application));
});

router.get("/mine/letter.pdf", async (req, res) => {
  const application = await findMine(req);
  const letter = await admissionLetter(application);
  if (!letter) throw new ApiError(404, "There is no admission letter yet.");
  sendPdf(res, letter, `Admission letter ${application.number}`);
});

router.post("/mine/documents", fileLimiter, readFile, async (req, res) => {
  const { kind, name } = uploadSchema.parse(req.query);
  const application = await findMine(req);
  checkOpen(application);
  await saveDocument(application._id, kind, name, req);
  // She has answered, so the office should look again. What it asked stays on her page.
  await Application.updateOne({ _id: application._id, status: "asked" }, { status: "new" });
  res.status(201).json({ message: "Uploaded." });
});

router.delete("/mine/documents/:documentId", async (req, res) => {
  const application = await findMine(req);
  checkOpen(application);
  const deleted = await deleteDocuments({ _id: req.params.documentId, application: application._id }).catch(() => 0);
  if (deleted === 0) throw new ApiError(404, "File not found.");
  res.json({ message: "Removed." });
});

// ---------- The office ----------

router.use(requireAuth, requireFinance);
const adminOnly = requireRole("admin");

async function findApplication(id: unknown) {
  const application = await Application.findById(id).catch(() => null);
  if (!application) throw new ApiError(404, "Application not found.");
  return application;
}

// GET /api/applications?status=new|asked|admitted|declined
router.get("/", async (req, res) => {
  const status = APPLICATION_STATUSES.find((s) => s === req.query.status);
  const [applications, programmes, counts] = await Promise.all([
    Application.find(status ? { status } : {}).sort({ createdAt: -1 }),
    Programme.find().select("name"),
    Application.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);
  const names = new Map(programmes.map((p) => [p.id as string, p.name]));
  res.json({ applications: applications.map((a) => rowView(a, names)), counts: Object.fromEntries(counts.map((c) => [c._id, c.count])) });
});

router.get("/settings", adminOnly, async (_req, res) => {
  // With no course on offer the form can't show, so the page warns about it.
  const [settings, used, courses] = await Promise.all([loadSettings(), spaceUsed(), Programme.countDocuments({ isActive: true })]);
  res.json({ settings, used, courses });
});

router.put("/settings", adminOnly, async (req, res) => {
  await ApplicationSettings.updateOne({}, settingsSchema.parse(req.body), { upsert: true });
  res.json({ message: "Settings saved." });
});

router.get("/:id", async (req, res) => {
  res.json(await officeView(await findApplication(req.params.id), req.user!));
});

router.get("/:id/documents/:documentId", adminOnly, async (req, res) => {
  const document = await ApplicationDocument.findOne({ _id: req.params.documentId, application: req.params.id }).catch(() => null);
  const file = document && (await ApplicationFile.findById(document._id));
  if (!document || !file) throw new ApiError(404, "File not found.");
  res.set("Cache-Control", "private, no-store");
  res.set("Content-Disposition", `inline; filename="${document.name.replace(/[^\w.-]+/g, "_")}"`);
  res.type(document.mimeType).send(file.data);
});

// For copies brought to the office.
router.post("/:id/documents", adminOnly, readFile, async (req, res) => {
  const { kind, name } = uploadSchema.parse(req.query);
  const application = await findApplication(req.params.id);
  checkOpen(application);
  await saveDocument(application._id, kind, name, req);
  res.locals.auditLabel = `${applicationLabel(application)}, ${name}`;
  res.status(201).json({ message: "Uploaded." });
});

router.delete("/:id/documents/:documentId", adminOnly, async (req, res) => {
  const application = await findApplication(req.params.id);
  const deleted = await deleteDocuments({ _id: req.params.documentId, application: application._id }).catch(() => 0);
  if (deleted === 0) throw new ApiError(404, "File not found.");
  res.locals.auditLabel = applicationLabel(application);
  res.json({ message: "File removed." });
});

// The application fee. It is an ordinary payment with an ordinary receipt, only not a trainee's, so
// it counts in the day's takings but never in anyone's fee balance.
router.post("/:id/fee", async (req, res) => {
  const data = feeSchema.parse(req.body);
  const application = await findApplication(req.params.id);
  const reference = checkReference(data.method, data.reference);
  // Claimed first, so two people pressing at once can't both record it.
  const _id = new Types.ObjectId();
  const claimed = await Application.updateOne({ _id: application._id, feePayment: null } as Record<string, unknown>, { feePayment: _id });
  if (claimed.modifiedCount === 0) throw new ApiError(409, "The application fee is already recorded.");
  const payment = await createPayment({ ...data, _id, reference, application: application._id }, req.user!).catch(async (err: unknown) => {
    await Application.updateOne({ _id: application._id }, { $unset: { feePayment: 1 } });
    throw err;
  });
  await emailApplicant(application, "Application fee received", [
    "We have received your application fee. Thank you.",
    [
      ["Receipt number", payment.receiptNo],
      ["Amount", kes(payment.amount)],
      ["Method", [methodNames[data.method], payment.reference].filter(Boolean).join(" ")],
    ],
  ]);
  res.locals.auditLabel = `${payment.receiptNo}, ${kes(payment.amount)}, ${applicationLabel(application)}`;
  res.status(201).json({ message: `${kes(payment.amount)} recorded on receipt ${payment.receiptNo}.`, paymentId: payment.id });
});

const told = (emailed: boolean) => (emailed ? "She was told by email." : "She gave no email address, so please call her.");

// Moves an application on, unless someone else has just decided it.
async function decide(a: ApplicationDoc, change: Record<string, unknown>) {
  const done = await Application.updateOne({ _id: a._id, status: { $in: ["new", "asked"] } }, change);
  if (done.matchedCount === 0) throw new ApiError(409, "This application has already been decided. Reload the page.");
}

// Asks for something that is missing.
router.post("/:id/ask", adminOnly, async (req, res) => {
  const { message } = messageSchema.parse(req.body);
  const application = await findApplication(req.params.id);
  await decide(application, { status: "asked", message });
  const emailed = await emailApplicant(application, "About your application", ["The college needs something more for your application:", message]);
  res.locals.auditLabel = applicationLabel(application);
  res.json({ message: `Saved on her page. ${told(emailed)}` });
});

router.post("/:id/decline", adminOnly, async (req, res) => {
  const { message } = messageSchema.parse(req.body);
  const application = await findApplication(req.params.id);
  await decide(application, { status: "declined", message, decidedAt: new Date() });
  const emailed = await emailApplicant(application, "About your application", ["Thank you for applying to Petal Ladies VTC. We are sorry that we can't offer you a place this time.", message]);
  res.locals.auditLabel = applicationLabel(application);
  res.json({ message: `Application declined. ${told(emailed)}` });
});

router.post("/:id/reopen", adminOnly, async (req, res) => {
  const application = await findApplication(req.params.id);
  const done = await Application.updateOne({ _id: application._id, status: "declined" }, { $set: { status: "new" }, $unset: { message: 1, decidedAt: 1 } });
  if (done.matchedCount === 0) throw new ApiError(400, "Only a declined application can be opened again.");
  res.locals.auditLabel = applicationLabel(application);
  res.json({ message: "The application is open again." });
});

// Makes her a trainee.
router.post("/:id/admit", adminOnly, async (req, res) => {
  const data = admitSchema.parse(req.body);
  const application = await findApplication(req.params.id);
  const admissionNo = data.admissionNo.toUpperCase();
  const existing = await Trainee.findOne({ admissionNo });
  if (existing) throw new ApiError(409, `Admission number ${admissionNo} is already used by ${existing.firstName} ${existing.lastName}.`);
  const cohort = data.cohortId ? await Cohort.findById(data.cohortId).catch(() => null) : null;
  if (data.cohortId && !cohort) throw new ApiError(400, "That cohort no longer exists.");

  // Claimed first, so pressing twice can't make two trainees. Given back if her record can't be made.
  const before = { status: application.status, message: application.message };
  await decide(application, { $set: { status: "admitted", decidedAt: new Date() }, $unset: { message: 1 } });
  const { firstName, middleName, lastName, dateOfBirth, idType, idNumber, kcseGrade, phone: ownPhone, email, contactName, contactPhone, sponsor } = application;
  let trainee;
  try {
    trainee = await Trainee.create({
      ...{ firstName, middleName, lastName, dateOfBirth, idType, idNumber, kcseGrade, phone: ownPhone, email, contactName, contactPhone, sponsor },
      admissionNo,
      cohort: cohort?._id,
      admissionDate: data.reportOn,
      application: application._id,
    });
    await Application.updateOne({ _id: application._id }, { trainee: trainee._id });
  } catch (err) {
    if (trainee) await trainee.deleteOne();
    await Application.updateOne({ _id: application._id }, { $set: before, $unset: { decidedAt: 1 } });
    throw err;
  }

  // From here she is admitted, so a problem with the login is told but doesn't undo it.
  let login = "";
  if (data.createLogin) {
    const taken = await User.exists({ admissionNo });
    if (taken) login = (await linkExistingLogin(trainee)) ? " She was joined to the login that already had this number." : " Her login could not be made: another account uses this number.";
    else if (!email || (await emailTaken(email))) login = ` No login was made: ${email ? "another account uses her email address" : "she gave no email address"}. Make one on her record.`;
    else {
      login = await createLogin(trainee, true).then(
        () => " A link to choose a password was emailed to her.",
        () => " Her login could not be made. Try again on her record.",
      );
    }
  }
  const emailed = await emailApplicant(application, "You have been admitted", [
    "Congratulations! We are pleased to offer you a place at Petal Ladies VTC.",
    [
      ["Admission number", admissionNo],
      ["Report on", new Date(data.reportOn).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })],
    ],
    "Your admission letter is on your application page.",
  ]);
  res.locals.auditLabel = `${applicationLabel(application)}, now ${traineeLabel(trainee)}`;
  res.json({ message: `Admitted as ${admissionNo}. ${told(emailed)}${login}`, traineeId: trainee.id });
});

router.get("/:id/letter.pdf", adminOnly, async (req, res) => {
  const application = await findApplication(req.params.id);
  const letter = await admissionLetter(application);
  if (!letter) throw new ApiError(404, "There is no admission letter yet.");
  sendPdf(res, letter, `Admission letter ${application.number}`);
});

// For spam, tests, and people who ask for their details to be removed.
router.delete("/:id", adminOnly, async (req, res) => {
  const application = await findApplication(req.params.id);
  if (application.status === "admitted") throw new ApiError(400, "She was admitted, so her application stays with her record.");
  if (await Payment.exists({ application: application._id })) throw new ApiError(400, "A payment was recorded for this application, so it can't be deleted. Decline it instead.");
  await deleteDocuments({ application: application._id });
  await application.deleteOne();
  res.locals.auditLabel = applicationLabel(application);
  res.json({ message: `${applicationLabel(application)} deleted.` });
});

export default router;
