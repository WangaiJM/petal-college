// A trainee's fees: totals, her statement, and what each viewer sees of it.
import { isSuperAdmin } from "../../middleware/auth.js";
import { personName } from "../assessment/markSheet.js";
import { cohortName } from "../cohorts/cohort.model.js";
import { Trainee, type TraineeRecord } from "../trainees/trainee.model.js";
import { User, type UserDoc } from "../users/user.model.js";
import { Invoice, type InvoiceRecord } from "./invoice.model.js";
import { statementLines } from "./money.js";
import { Payment, methodNames, type PaymentRecord } from "./payment.model.js";

// The Kenyan day a moment falls on.
const dayOf = (date: Date) => date.toLocaleDateString("sv-SE", { timeZone: "Africa/Nairobi" });

// An invoice can be emailed again only after this long, so pressing twice doesn't send it twice.
export const INVOICE_EMAIL_WAIT = 60 * 60 * 1000;

export type FeeTrainee = TraineeRecord & { aidPercent?: number; aidName?: string };
export async function findFeeTrainees(filter: Record<string, unknown>) {
  return (await Trainee.find(filter)
    .sort({ firstName: 1, lastName: 1 })
    .populate({ path: "cohort", populate: { path: "programme", select: "name code" } })
    .lean()) as unknown as (Omit<FeeTrainee, "guardians" | "user"> & { guardians: unknown[]; user?: unknown })[];
}
export type FeeTraineeRow = Awaited<ReturnType<typeof findFeeTrainees>>[number];

export function feeTraineeView(t: FeeTraineeRow) {
  return {
    id: String(t._id),
    name: personName(t),
    admissionNo: t.admissionNo,
    status: t.status,
    cohortName: t.cohort ? cohortName(t.cohort, t.cohort.programme?.code ?? "") : undefined,
    programmeName: t.cohort?.programme?.name,
    aidPercent: t.aidPercent ?? 0,
    aidName: t.aidName,
  };
}

// Billed and paid for each trainee, by id. Cancelled payments don't count.
export async function totalsOf(traineeIds: unknown[]) {
  const trainee = { $in: traineeIds };
  type Sum = { _id: unknown; sum: number };
  const [billed, paid] = await Promise.all([
    Invoice.aggregate<Sum>([{ $match: { trainee } }, { $group: { _id: "$trainee", sum: { $sum: "$total" } } }]),
    Payment.aggregate<Sum>([{ $match: { trainee, cancelledAt: null } }, { $group: { _id: "$trainee", sum: { $sum: "$amount" } } }]),
  ]);
  const billedBy = new Map(billed.map((r) => [String(r._id), r.sum]));
  const paidBy = new Map(paid.map((r) => [String(r._id), r.sum]));
  return (id: unknown) => {
    const invoiced = billedBy.get(String(id)) ?? 0;
    const received = paidBy.get(String(id)) ?? 0;
    return { billed: invoiced, paid: received, balance: invoiced - received };
  };
}

export async function balanceOf(traineeId: unknown) {
  return (await totalsOf([traineeId]))(traineeId).balance;
}

export function invoiceView(i: InvoiceRecord) {
  const waitUntil = i.emailedAt ? i.emailedAt.getTime() + INVOICE_EMAIL_WAIT : 0;
  return {
    id: String(i._id),
    year: i.year,
    term: i.term,
    yearOfStudy: i.yearOfStudy,
    items: i.items.map(({ name, amount }) => ({ name, amount })),
    aidPercent: i.aidPercent,
    aidName: i.aidName,
    aidAmount: i.aidAmount,
    total: i.total,
    note: i.note,
    date: dayOf(i.createdAt),
    emailedAt: i.emailedAt,
    canEmail: waitUntil < Date.now(),
  };
}

// Payments as finance staff see them. Other admins must not learn the super admin's name.
export async function paymentViews(payments: PaymentRecord[], viewer: UserDoc) {
  const hidden = isSuperAdmin(viewer) ? [] : (await User.find({ isSuperAdmin: true }).select("_id").lean()).map((u) => String(u._id));
  const name = (id: unknown, stored?: string) => (id && hidden.includes(String(id)) ? undefined : stored);
  return payments.map((p) => ({
    id: String(p._id),
    receiptNo: p.receiptNo,
    amount: p.amount,
    method: p.method,
    reference: p.reference,
    date: p.date,
    payer: p.payer,
    note: p.note,
    recordedByName: name(p.recordedBy, p.recordedByName),
    cancelledAt: p.cancelledAt,
    cancelledByName: name(p.cancelledBy, p.cancelledByName),
    cancelReason: p.cancelReason,
  }));
}

export const paymentLine = (p: { receiptNo: string; method: PaymentRecord["method"]; reference?: string }) =>
  `Payment ${p.receiptNo} (${[methodNames[p.method], p.reference].filter(Boolean).join(" ")})`;

// forFinance: with cancelled payments, office notes and who recorded what.
export async function buildStatement(t: FeeTraineeRow, viewer: UserDoc, forFinance: boolean) {
  const [invoices, payments] = (await Promise.all([
    Invoice.find({ trainee: t._id }).sort({ year: 1, term: 1 }).lean(),
    Payment.find({ trainee: t._id, ...(forFinance ? {} : { cancelledAt: null }) }).sort({ date: 1, createdAt: 1 }).lean(),
  ])) as unknown as [InvoiceRecord[], PaymentRecord[]];
  const invoiceList = invoices.map(invoiceView);
  const paymentList = await paymentViews(payments, viewer);
  const counted = paymentList.filter((p) => !p.cancelledAt);
  const lines = statementLines(
    invoiceList.map((i) => ({ date: i.date, description: `Term ${i.term} ${i.year} fees`, charge: i.total, payment: 0 })),
    counted.map((p) => ({ date: p.date, description: paymentLine(p), charge: 0, payment: p.amount })),
  );
  const billed = invoiceList.reduce((sum, i) => sum + i.total, 0);
  const paid = counted.reduce((sum, p) => sum + p.amount, 0);
  return {
    trainee: feeTraineeView(t),
    // The office's notes and names are not for trainees and guardians.
    invoices: forFinance ? invoiceList : invoiceList.map((i) => ({ ...i, note: undefined, emailedAt: undefined, canEmail: undefined })),
    payments: forFinance ? paymentList : paymentList.map((p) => ({ ...p, note: undefined, recordedByName: undefined })),
    lines,
    totals: { billed, paid, balance: billed - paid },
  };
}
export type Statement = Awaited<ReturnType<typeof buildStatement>>;
