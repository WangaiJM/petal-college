// What the dashboard shows admins and staff: four figures, trainees by programme and, for those who
// manage fees, a fee summary.
import { Router } from "express";
import { isFinance, requireAuth, requireRole } from "../../middleware/auth.js";
import { today } from "../../utils/date.js";
import { Application } from "../applications/application.model.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { Payment } from "../fees/payment.model.js";
import { totalsOf } from "../fees/statement.js";
import { Programme } from "../programmes/programme.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import { lastMonths, sumBalances } from "./figures.js";

const router = Router();

// Active trainees in each programme, the biggest first.
async function traineesByProgramme() {
  const [counts, cohorts, programmes] = await Promise.all([
    Trainee.aggregate<{ _id: unknown; count: number }>([{ $match: { status: "active" } }, { $group: { _id: "$cohort", count: { $sum: 1 } } }]),
    Cohort.find().select("programme").lean(),
    Programme.find().select("name").lean(),
  ]);
  const programmeOf = new Map(cohorts.map((c) => [String(c._id), String(c.programme)]));
  const nameOf = new Map(programmes.map((p) => [String(p._id), p.name]));
  const byName = new Map<string, number>();
  for (const { _id, count } of counts) {
    const name = nameOf.get(programmeOf.get(String(_id)) ?? "") ?? "Not in a cohort yet";
    byName.set(name, (byName.get(name) ?? 0) + count);
  }
  return [...byName].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// Totals of active trainees, as the Fee Balances page first shows them, and what came in each month.
// Application fees are not part of anyone's fees, so they are left out.
async function feeSummary() {
  const months = lastMonths(today(), 6);
  const [trainees, received] = await Promise.all([
    Trainee.find({ status: "active" }).distinct("_id"),
    Payment.aggregate<{ _id: string; amount: number; payments: number }>([
      { $match: { trainee: { $ne: null }, cancelledAt: null, date: { $gte: `${months[0]}-01` } } },
      { $group: { _id: { $substrBytes: ["$date", 0, 7] }, amount: { $sum: "$amount" }, payments: { $sum: 1 } } },
    ]),
  ]);
  const totals = await totalsOf(trainees);
  return {
    ...sumBalances(trainees.map((id) => totals(id))),
    months: months.map((month) => {
      const found = received.find((r) => r._id === month);
      return { month, amount: found?.amount ?? 0, payments: found?.payments ?? 0 };
    }),
  };
}

// GET /api/dashboard/stats
router.get("/stats", requireAuth, requireRole("admin", "staff"), async (req, res) => {
  const finance = isFinance(req.user!);
  const [trainees, cohorts, programmes, byProgramme, newApplications, fees] = await Promise.all([
    Trainee.countDocuments({ status: "active" }),
    Cohort.countDocuments({ isActive: true }),
    Programme.countDocuments({ isActive: true }),
    traineesByProgramme(),
    // Only admins and the bursar can open applications and fees.
    finance ? Application.countDocuments({ status: "new" }) : null,
    finance ? feeSummary() : null,
  ]);
  res.json({ trainees, cohorts, programmes, newApplications, byProgramme, fees });
});

export default router;
