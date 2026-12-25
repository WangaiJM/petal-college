// Billing a term: an invoice for each trainee, from the fees of her programme and year of study.
import { ApiError } from "../../utils/ApiError.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { emailInvoice, recipientsOf } from "./feeEmails.js";
import { FeeStructure } from "./feeStructure.model.js";
import { Invoice, type InvoiceRecord } from "./invoice.model.js";
import { invoiceTotals } from "./money.js";
import { feeTraineeView, findFeeTrainees, totalsOf } from "./statement.js";

type BillRequest = { year: number; term: number; cohortId?: string; traineeId?: string; email: boolean; dryRun: boolean };

// A whole cohort: its active trainees. One trainee: also if she is deferred, e.g. she comes back.
async function whoToBill({ cohortId, traineeId }: BillRequest) {
  if (traineeId) {
    const [trainee] = await findFeeTrainees({ _id: traineeId }).catch(() => []);
    if (!trainee) throw new ApiError(404, "Trainee not found.");
    if (!trainee.cohort) throw new ApiError(400, "Put her in a cohort first: her fees depend on it.");
    return [trainee];
  }
  const cohorts = await Cohort.find(cohortId ? { _id: cohortId } : { isActive: true }).select("_id").lean().catch(() => []);
  if (cohorts.length === 0) throw new ApiError(400, "There is no such cohort.");
  return findFeeTrainees({ status: "active", cohort: { $in: cohorts.map((c) => c._id) } });
}

export async function billTrainees(request: BillRequest, createdBy: unknown) {
  const { year, term } = request;
  const trainees = await whoToBill(request);
  const cohortIds = [...new Set(trainees.map((t) => String(t.cohort!._id)))];
  const [structures, cohorts, billedAlready] = await Promise.all([
    FeeStructure.find({ year, term }).lean(),
    Cohort.find({ _id: { $in: cohortIds } }).select("programme").lean(),
    Invoice.distinct("trainee", { year, term, trainee: { $in: trainees.map((t) => t._id) } } as Record<string, unknown>),
  ]);
  const programmeOf = new Map(cohorts.map((c) => [String(c._id), String(c.programme)]));
  const structureOf = new Map(structures.map((s) => [`${s.programme}|${s.yearOfStudy}`, s]));
  const billed = new Set(billedAlready.map(String));

  const plan = trainees.map((trainee) => {
    const { yearOfStudy } = trainee.cohort!;
    const structure = structureOf.get(`${programmeOf.get(String(trainee.cohort!._id))}|${yearOfStudy}`);
    if (billed.has(String(trainee._id))) return { trainee, action: "skip" as const, message: "Already billed for this term" };
    if (!structure) return { trainee, action: "missing" as const, message: `No fees set for year ${yearOfStudy} of her course` };
    const items = structure.items.map((i) => ({ name: i.name, amount: i.amount }));
    const aidPercent = trainee.aidPercent ?? 0;
    const invoice = { trainee: trainee._id, cohort: trainee.cohort!._id, year, term, yearOfStudy, items, aidPercent, aidName: trainee.aidName, ...invoiceTotals(items, aidPercent), createdBy };
    return { trainee, action: "create" as const, message: aidPercent > 0 ? `${aidPercent}% ${trainee.aidName || "bursary"}` : undefined, invoice };
  });

  // All at once. If someone else bills her at the same moment, the database refuses the second one.
  const saved = new Map<string, InvoiceRecord>();
  if (!request.dryRun) {
    const results = await Promise.allSettled(plan.flatMap((p) => (p.invoice ? Invoice.create(p.invoice as Record<string, unknown>) : [])));
    for (const r of results) if (r.status === "fulfilled") saved.set(String(r.value.trainee), r.value.toObject() as unknown as InvoiceRecord);
  }
  const rows = plan.map(({ trainee, action, message, invoice }) => {
    const row = { ...feeTraineeView(trainee), action: action as "create" | "skip" | "missing", message, total: invoice?.total };
    if (invoice && !request.dryRun && !saved.has(String(trainee._id))) return { ...row, action: "skip" as const, message: "Not billed. Look at her fees page", total: undefined };
    return row;
  });

  let emails = 0;
  if (request.email && saved.size > 0) {
    const billedNow = trainees.filter((t) => saved.has(String(t._id)));
    const [recipients, totals] = await Promise.all([recipientsOf(billedNow), totalsOf(billedNow.map((t) => t._id))]);
    // A cohort's invoices are one mailing in the Email Log and wait behind single emails.
    const batch = request.traineeId ? undefined : `fee-invoice-${year}-${term}-${Date.now()}`;
    for (const trainee of billedNow) {
      const invoice = saved.get(String(trainee._id))!;
      const sent = await emailInvoice(trainee, recipients.get(String(trainee._id)) ?? [], invoice, totals(trainee._id).balance, batch);
      if (sent > 0) await Invoice.updateOne({ _id: invoice._id } as Record<string, unknown>, { emailedAt: new Date() });
      emails += sent;
    }
  }
  const count = (action: string) => rows.filter((r) => r.action === action).length;
  const total = rows.reduce((sum, r) => sum + (r.total ?? 0), 0);
  return { dryRun: request.dryRun, rows, summary: { create: count("create"), skip: count("skip"), missing: count("missing"), total, emails } };
}
