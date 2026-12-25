// Fees: structures, invoices (one per trainee per term), payments, balances and reminders.
//
// Admins and the bursar (staff whose position is Bursar) manage them. A trainee sees her own
// statement, and a guardian those of the trainees linked to them.
import { Router } from "express";
import { z } from "zod";
import { isFinance, requireAuth, requireFinance, requireRole } from "../../middleware/auth.js";
import { sendPdf } from "../../services/pdf.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { Programme } from "../programmes/programme.model.js";
import { Application, applicationLabel } from "../applications/application.model.js";
import { TRAINEE_STATUSES, Trainee, traineeLabel } from "../trainees/trainee.model.js";
import type { UserDoc } from "../users/user.model.js";
import { billTrainees } from "./billing.js";
import { emailInvoice, emailReceipt, recipientsOf } from "./feeEmails.js";
import { receiptPdf, statementPdf } from "./feePdf.js";
import { reminderPreview, sendReminders } from "./feeReminders.js";
import { FeeStructure } from "./feeStructure.model.js";
import { INVOICE_EMAIL_WAIT, balanceOf, buildStatement, feeTraineeView, findFeeTrainees, paymentViews, totalsOf } from "./statement.js";
import { Invoice, type InvoiceRecord } from "./invoice.model.js";
import { invoiceTotals, kes, sumItems } from "./money.js";
import { PAYMENT_METHODS, Payment, checkReference, createPayment, type PaymentRecord } from "./payment.model.js";

const router = Router();
router.use(requireAuth);

const MAX_AMOUNT = 10_000_000;
const text = (max: number) => z.string().trim().max(max, `At most ${max} characters`);
const year = z.coerce.number().int().min(2020, "Enter a valid year").max(2100, "Enter a valid year");
const term = z.number().int().min(1, "The term must be 1, 2 or 3").max(3, "The term must be 1, 2 or 3");
const shillings = z.number("Enter an amount").int("Amounts are whole shillings").max(MAX_AMOUNT, "That amount is too large");
const items = z
  .array(z.object({ name: text(80).min(1, "Every item needs a name"), amount: shillings.min(0, "Amounts can't be negative") }))
  .max(30, "Use at most 30 items");
const aid = {
  aidPercent: z.number("Enter the share as a number").min(0, "The share must be between 0 and 100%").max(100, "The share must be between 0 and 100%"),
  aidName: text(80),
};

const structureSchema = z.object({
  programmeId: z.string(),
  year,
  yearOfStudy: z.number().int().min(1).max(6),
  terms: z.array(term).min(1, "Pick at least one term"),
  items, // none removes the fees
});
const billSchema = z.object({
  year,
  term,
  cohortId: z.string().optional(), // neither this nor traineeId: every running cohort
  traineeId: z.string().optional(),
  email: z.boolean(),
  dryRun: z.boolean(),
});
const invoiceSchema = z.object({ items: items.min(1, "Add at least one item"), ...aid, note: text(300) });
const paymentSchema = z.object({
  traineeId: z.string(),
  amount: shillings.min(1, "Enter the amount"),
  method: z.enum(PAYMENT_METHODS),
  reference: text(40),
  date: z.iso.date("Enter the day it was paid").refine((d) => d <= today(), "The day it was paid can't be in the future"),
  payer: text(100),
  note: text(300),
  email: z.boolean(),
});
const minBalance = z.coerce.number().int().min(1, "Enter at least 1 shilling").max(MAX_AMOUNT);

const fullName = (user: UserDoc) => `${user.firstName} ${user.lastName}`;

async function findOne(id: unknown) {
  const [trainee] = await findFeeTrainees({ _id: id }).catch(() => []);
  if (!trainee) throw new ApiError(404, "Trainee not found.");
  return trainee;
}

// For a statement or receipt: finance staff, the trainee herself and her guardians. To anyone else
// it doesn't exist.
async function openFees(id: unknown, user: UserDoc) {
  const trainee = await findOne(id);
  const finance = isFinance(user);
  const isHers = user.role === "trainee" && String(trainee.user) === user.id;
  const isGuardian = user.role === "guardian" && trainee.guardians.some((g) => String(g) === user.id);
  if (!finance && !isHers && !isGuardian) throw new ApiError(404, "Trainee not found.");
  return { trainee, finance };
}

// ---------- Fee structures ----------

// GET /api/fees/structures?year=2027
router.get("/structures", requireFinance, async (req, res) => {
  const wanted = year.parse(req.query.year);
  const structures = await FeeStructure.find({ year: wanted }).lean();
  res.json({
    structures: structures.map((s) => ({
      programmeId: String(s.programme),
      yearOfStudy: s.yearOfStudy,
      term: s.term,
      items: s.items.map((i) => ({ name: i.name, amount: i.amount })),
      total: sumItems(s.items),
    })),
  });
});

// Sets the same items for one or more terms. Invoices already made don't change.
router.put("/structures", requireFinance, async (req, res) => {
  const { programmeId, terms, items: wanted, ...key } = structureSchema.parse(req.body);
  const programme = await Programme.findById(programmeId).catch(() => null);
  if (!programme) throw new ApiError(400, "That programme no longer exists.");
  const names = `Term ${[...new Set(terms)].sort().join(", ")} ${key.year}`;
  if (wanted.length === 0) {
    await FeeStructure.deleteMany({ programme: programme._id, ...key, term: { $in: terms } });
  } else {
    await Promise.all([...new Set(terms)].map((t) => FeeStructure.updateOne({ programme: programme._id, ...key, term: t }, { items: wanted }, { upsert: true })));
  }
  res.locals.auditLabel = `${programme.name}, year ${key.yearOfStudy}, ${names}`;
  res.json({ message: wanted.length === 0 ? `Fees removed for ${names}.` : `Fees saved for ${names}. Invoices already made are not changed.` });
});

// Starts a new year from an earlier one. What the new year already has is left as it is.
router.post("/structures/copy", requireFinance, async (req, res) => {
  const { fromYear, toYear } = z.object({ fromYear: year, toYear: year }).parse(req.body);
  if (fromYear === toYear) throw new ApiError(400, "Pick two different years.");
  const source = await FeeStructure.find({ year: fromYear }).lean();
  if (source.length === 0) throw new ApiError(400, `No fees were set for ${fromYear}.`);
  const results = await Promise.all(
    source.map((s) =>
      FeeStructure.updateOne(
        { programme: s.programme, year: toYear, term: s.term, yearOfStudy: s.yearOfStudy },
        { $setOnInsert: { items: s.items.map((i) => ({ name: i.name, amount: i.amount })) } },
        { upsert: true },
      ),
    ),
  );
  const copied = results.filter((r) => r.upsertedCount > 0).length;
  res.locals.auditLabel = `${fromYear} to ${toYear}`;
  res.json({ message: `Fees of ${copied} ${copied === 1 ? "term" : "terms"} copied from ${fromYear}.` });
});

// ---------- Invoices ----------

// POST /api/fees/invoices/bill — with dryRun, only says what would happen.
router.post("/invoices/bill", requireFinance, async (req, res) => {
  const data = billSchema.parse(req.body);
  const result = await billTrainees(data, req.user!._id);
  res.locals.auditLabel = `Term ${data.term} ${data.year}: ${result.summary.create} billed, ${kes(result.summary.total)}`;
  res.json(result);
});

async function findInvoice(id: unknown) {
  const invoice = await Invoice.findById(id).catch(() => null);
  if (!invoice) throw new ApiError(404, "Invoice not found.");
  const trainee = await findOne(invoice.trainee);
  return { invoice, trainee, label: `Term ${invoice.term} ${invoice.year}, ${traineeLabel(trainee)}` };
}

router.put("/invoices/:id", requireFinance, async (req, res) => {
  const data = invoiceSchema.parse(req.body);
  const { invoice, label } = await findInvoice(req.params.id);
  const before = invoice.total;
  invoice.set({ items: data.items, aidPercent: data.aidPercent, ...invoiceTotals(data.items, data.aidPercent) });
  invoice.set("aidName", (data.aidPercent > 0 && data.aidName) || undefined);
  invoice.set("note", data.note || undefined);
  await invoice.save();
  res.locals.auditLabel = `${label}: ${kes(before)} to ${kes(invoice.total)}`;
  res.json({ message: "Invoice saved." });
});

// For one billed by mistake. Her payments stay, as credit.
router.delete("/invoices/:id", requireFinance, async (req, res) => {
  const { invoice, label } = await findInvoice(req.params.id);
  await invoice.deleteOne();
  res.locals.auditLabel = `${label}: ${kes(invoice.total)}`;
  res.json({ message: `The Term ${invoice.term} ${invoice.year} invoice was deleted.` });
});

router.post("/invoices/:id/email", requireFinance, async (req, res) => {
  const { invoice, trainee, label } = await findInvoice(req.params.id);
  res.locals.auditLabel = label;
  const recipients = (await recipientsOf([trainee])).get(String(trainee._id)) ?? [];
  if (recipients.length === 0) throw new ApiError(400, "Neither she nor a guardian has an email address.");
  // Claimed in one step, so two quick presses can't both send it.
  const claimed = await Invoice.updateOne(
    { _id: invoice._id, $or: [{ emailedAt: null }, { emailedAt: { $lte: new Date(Date.now() - INVOICE_EMAIL_WAIT) } }] },
    { emailedAt: new Date() },
  );
  if (claimed.matchedCount === 0) throw new ApiError(429, "This invoice was emailed less than an hour ago.");
  const sent = await emailInvoice(trainee, recipients, invoice.toObject() as unknown as InvoiceRecord, await balanceOf(trainee._id));
  res.json({ message: `Invoice emailed to ${sent} ${sent === 1 ? "address" : "addresses"}.` });
});

// ---------- Balances and statements ----------

// GET /api/fees/balances?cohortId=&status= — status "" is everyone, also those who left.
router.get("/balances", requireFinance, async (req, res) => {
  const { cohortId, status } = req.query;
  const filter: Record<string, unknown> = {};
  if (typeof cohortId === "string" && cohortId) filter.cohort = cohortId === "none" ? null : cohortId;
  if (typeof status === "string" && TRAINEE_STATUSES.some((s) => s === status)) filter.status = status;
  const trainees = await findFeeTrainees(filter).catch(() => []); // e.g. a made-up cohort id
  const totals = await totalsOf(trainees.map((t) => t._id));
  const rows = trainees.map((t) => ({ ...feeTraineeView(t), phone: t.phone, ...totals(t._id) }));
  res.json({ rows });
});

// GET /api/fees/mine — a trainee's own statement, or those of a guardian's trainees.
router.get("/mine", requireRole("trainee", "guardian"), async (req, res) => {
  const trainees = await findFeeTrainees(req.user!.role === "trainee" ? { user: req.user!._id } : { guardians: req.user!._id });
  const statements = await Promise.all(trainees.map((t) => buildStatement(t, req.user!, false)));
  res.json({ statements });
});

router.get("/trainees/:id", requireFinance, async (req, res) => {
  const trainee = await findOne(req.params.id);
  const [statement, recipients] = await Promise.all([buildStatement(trainee, req.user!, true), recipientsOf([trainee])]);
  res.json({ ...statement, emails: recipients.get(String(trainee._id))?.length ?? 0 });
});

router.get("/trainees/:id/statement.pdf", async (req, res) => {
  const { trainee } = await openFees(req.params.id, req.user!);
  sendPdf(res, await statementPdf(await buildStatement(trainee, req.user!, false)), `Fee statement ${trainee.admissionNo}`);
});

// The share a bursary or sponsor covers, used for her invoices from now on.
router.put("/trainees/:id/aid", requireFinance, async (req, res) => {
  const { aidPercent, aidName } = z.object(aid).parse(req.body);
  const trainee = await findOne(req.params.id);
  await Trainee.updateOne({ _id: trainee._id }, aidPercent > 0 ? { $set: { aidPercent, aidName } } : { $unset: { aidPercent: 1, aidName: 1 } });
  res.locals.auditLabel = `${traineeLabel(trainee)}: ${aidPercent}%`;
  res.json({ message: "Saved. It counts for new invoices. To change one already made, edit that invoice." });
});

// ---------- Payments ----------

router.post("/payments", requireFinance, async (req, res) => {
  const data = paymentSchema.parse(req.body);
  const trainee = await findOne(data.traineeId);
  const reference = checkReference(data.method, data.reference);
  if (reference) {
    const same = await Payment.findOne({ trainee: trainee._id, method: data.method, reference, cancelledAt: null });
    if (same) throw new ApiError(409, `${reference} is already recorded for her, on receipt ${same.receiptNo}.`);
  }
  const { amount, method, date, payer, note } = data;
  const payment = await createPayment({ trainee: trainee._id, amount, method, reference, date, payer, note }, req.user!);
  res.locals.auditLabel = `${payment.receiptNo}, ${kes(payment.amount)}, ${traineeLabel(trainee)}`;
  const balance = await balanceOf(trainee._id);
  const recipients = data.email ? (await recipientsOf([trainee])).get(String(trainee._id)) ?? [] : [];
  const sent = await emailReceipt(trainee, recipients, payment.toObject() as unknown as PaymentRecord, balance);
  res.status(201).json({
    id: payment.id,
    receiptNo: payment.receiptNo,
    message: `${kes(payment.amount)} recorded on receipt ${payment.receiptNo}.${sent > 0 ? " The receipt was emailed." : data.email ? " There was no email address to send the receipt to." : ""}`,
  });
});

// GET /api/fees/payments?from=2027-01-01&to=2027-01-31 — money received in a period, this month if left out.
router.get("/payments", requireFinance, async (req, res) => {
  const now = today();
  const from = z.iso.date().catch(`${now.slice(0, 7)}-01`).parse(req.query.from);
  const to = z.iso.date().catch(now).parse(req.query.to);
  const payments = (await Payment.find({ date: { $gte: from, $lte: to } }).sort({ date: -1, createdAt: -1 }).lean()) as unknown as PaymentRecord[];
  const ids = (list: unknown[]) => ({ _id: { $in: list.filter(Boolean) } }) as Record<string, unknown>;
  const [views, trainees, applications] = await Promise.all([
    paymentViews(payments, req.user!),
    findFeeTrainees(ids(payments.map((p) => p.trainee))),
    Application.find(ids(payments.map((p) => p.application))).select("firstName lastName number"),
  ]);
  const applicationById = new Map(applications.map((a) => [a.id as string, a]));
  const byId = new Map(trainees.map((t) => [String(t._id), feeTraineeView(t)]));
  res.json({
    from,
    to,
    payments: views.flatMap((view, i) => {
      const a = applicationById.get(String(payments[i].application));
      if (a) return { ...view, applicationId: a.id as string, name: `${a.firstName} ${a.lastName}`, admissionNo: a.number };
      const t = byId.get(String(payments[i].trainee));
      return t ? { ...view, traineeId: t.id, name: t.name, admissionNo: t.admissionNo } : [];
    }),
  });
});

async function findPayment(id: unknown) {
  const payment = (await Payment.findById(id).lean().catch(() => null)) as unknown as PaymentRecord | null;
  if (!payment) throw new ApiError(404, "Payment not found.");
  return payment;
}

router.get("/payments/:id/receipt.pdf", async (req, res) => {
  const payment = await findPayment(req.params.id);
  if (payment.application) {
    const a = isFinance(req.user!) ? await Application.findById(payment.application) : null;
    if (!a) throw new ApiError(404, "Payment not found.");
    const programme = await Programme.findById(a.programme).select("name");
    return sendPdf(res, await receiptPdf({ name: `${a.firstName} ${a.lastName}`, number: a.number, programme: programme?.name ?? "" }, payment), `Receipt ${payment.receiptNo}`);
  }
  const { trainee, finance } = await openFees(payment.trainee, req.user!);
  if (payment.cancelledAt && !finance) throw new ApiError(404, "Payment not found.");
  sendPdf(res, await receiptPdf(feeTraineeView(trainee), payment, await balanceOf(trainee._id)), `Receipt ${payment.receiptNo}`);
});

router.post("/payments/:id/cancel", requireFinance, async (req, res) => {
  const { reason } = z.object({ reason: text(300).min(3, "Say why the payment is cancelled") }).parse(req.body);
  const payment = await findPayment(req.params.id);
  const application = payment.application ? await Application.findById(payment.application) : null;
  const label = application ? applicationLabel(application) : traineeLabel(await findOne(payment.trainee));
  const done = await Payment.updateOne(
    { _id: payment._id, cancelledAt: null },
    { cancelledAt: new Date(), cancelledBy: req.user!._id, cancelledByName: fullName(req.user!), cancelReason: reason },
  );
  if (done.matchedCount === 0) throw new ApiError(400, "This payment is already cancelled.");
  if (application) await Application.updateOne({ _id: application._id, feePayment: payment._id }, { $unset: { feePayment: 1 } }); // it can be recorded again
  res.locals.auditLabel = `${payment.receiptNo}, ${kes(payment.amount)}, ${label}`;
  res.json({ message: `Receipt ${payment.receiptNo} was cancelled.` });
});

// ---------- Reminders ----------

router.get("/reminders", requireFinance, async (req, res) => {
  res.json(await reminderPreview(minBalance.parse(req.query.minBalance)));
});

router.post("/reminders", requireFinance, async (req, res) => {
  const data = z.object({ minBalance }).parse(req.body);
  const { trainees, emails } = await sendReminders(data.minBalance, req.user!);
  res.locals.auditLabel = `${emails} emails, ${kes(data.minBalance)} or more`;
  res.json({ message: `Reminders for ${trainees} ${trainees === 1 ? "trainee" : "trainees"} are on their way (${emails} ${emails === 1 ? "email" : "emails"}).` });
});

export default router;
