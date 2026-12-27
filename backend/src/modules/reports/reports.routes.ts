// The college's figures for a year, and those for the government's annual return.
//
// Admins see everything, the principal all but the fees, and the bursar only the fees.
import { Router, type Request } from "express";
import { z } from "zod";
import { isFinance, isPrincipal, requireAuth, requireRole } from "../../middleware/auth.js";
import { sendPdf } from "../../services/pdf.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { reportPdf } from "./reportPdf.js";
import { GENDERS, QUALIFICATIONS, StaffDetail } from "./staffDetail.model.js";
import { annualReturn, loadStaff, reportYears, yearReport } from "./yearReport.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "staff"));
const adminOnly = requireRole("admin");

const staffSchema = z.object({
  gender: z.enum(GENDERS).or(z.literal("")),
  qualification: z.enum(QUALIFICATIONS).or(z.literal("")),
  disability: z.enum(["yes", "no", ""]),
});

const thisYear = () => Number(today().slice(0, 4));
function yearOf(req: Request) {
  const year = req.query.year === undefined ? thisYear() : Number(req.query.year);
  if (!Number.isInteger(year) || year < 2000 || year > thisYear()) throw new ApiError(400, "Pick a year up to this one.");
  return year;
}

async function reportFor(req: Request) {
  const sees = { training: isPrincipal(req.user!), fees: isFinance(req.user!) };
  if (!sees.training && !sees.fees) throw new ApiError(403, "Only admins, the principal and the bursar can see the reports.");
  return yearReport(yearOf(req), today(), sees);
}

async function returnFor(req: Request) {
  if (!isPrincipal(req.user!)) throw new ApiError(403, "Only admins and the principal can see the annual return.");
  return annualReturn(yearOf(req), today());
}

// GET /api/reports?year=2027
router.get("/", async (req, res) => {
  res.json({ ...(await reportFor(req)), years: await reportYears(today()) });
});

router.get("/report.pdf", async (req, res) => {
  const report = await reportFor(req);
  sendPdf(res, await reportPdf("College report", report, "For the college's own use."), `College report ${report.year}`);
});

router.get("/return", async (req, res) => {
  res.json({ ...(await returnFor(req)), years: await reportYears(today()) });
});

// The government's own form is not known here, so this holds the figures to copy into it.
router.get("/return.pdf", async (req, res) => {
  const report = await returnFor(req);
  sendPdf(res, await reportPdf("Annual return figures", report, "Figures for filling in the annual return. All trainees are women: Petal Ladies VTC is a ladies-only college."), `Annual return ${report.year}`);
});

// ---------- What the return asks about staff ----------

router.get("/staff", adminOnly, async (_req, res) => {
  res.json({ staff: await loadStaff() });
});

router.put("/staff/:id", adminOnly, async (req, res) => {
  const data = staffSchema.parse(req.body);
  const person = (await loadStaff()).find((s) => s.id === req.params.id); // never the super admin
  if (!person) throw new ApiError(404, "Staff member not found.");
  const known = Object.entries(data).filter(([, value]) => value);
  const empty = Object.entries(data).filter(([, value]) => !value);
  await StaffDetail.updateOne(
    { user: person.id } as Record<string, unknown>,
    { ...(known.length > 0 && { $set: Object.fromEntries(known) }), ...(empty.length > 0 && { $unset: Object.fromEntries(empty.map(([key]) => [key, 1])) }) },
    { upsert: true },
  );
  res.locals.auditLabel = person.name;
  res.json({ message: `Saved for ${person.name}.` });
});

export default router;
