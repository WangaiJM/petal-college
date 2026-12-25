// Unit assessment: the rules, each unit's assessment items, mark sheets, releasing, and results.
//
// Admins set the rules and items, may enter any marks, and release results. A trainer enters marks
// only for the units they train. A cohort's coordinator and the principal can look at its results.
// A trainee and her guardians see released results only.
import { Router } from "express";
import { z } from "zod";
import { isPrincipal, requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { UnitTrainer } from "../cohorts/unitTrainer.model.js";
import { Programme } from "../programmes/programme.model.js";
import { Unit, itemsOf, unitView } from "../programmes/unit.model.js";
import { Trainee, hasLeft, traineeLabel } from "../trainees/trainee.model.js";
import type { UserDoc } from "../users/user.model.js";
import { Attempt, findAttempts, marksOf } from "./attempt.model.js";
import { FIXED_COLUMNS, checkRow, columnKey, importMarks, loadSheet, personName, saveRow, sheetView, type MarksInput } from "./markSheet.js";
import { ITEM_TYPES, decide } from "./outcome.js";
import { buildReports, findForReport } from "./report.js";
import { progressReportsPdf } from "./reportPdf.js";
import { AssessmentRules, loadRules } from "./rules.model.js";

const router = Router();
router.use(requireAuth);
const staffOnly = requireRole("admin", "staff");
const adminOnly = requireRole("admin");

const percent = z.number().min(0, "Enter a percentage from 0 to 100").max(100, "Enter a percentage from 0 to 100");
const rulesSchema = z
  .object({
    passMark: percent.min(1, "The pass mark must be at least 1%"),
    minPractical: percent,
    bands: z.array(z.object({ name: z.string().trim().min(1, "Give every grade a name").max(40), min: percent })).max(10),
  })
  .refine((r) => r.bands.every((b) => b.min >= r.passMark), { message: "A grade can't start below the pass mark", path: ["bands"] })
  .refine((r) => new Set(r.bands.map((b) => b.min)).size === r.bands.length, { message: "Two grades start at the same mark", path: ["bands"] });

const itemsSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().optional(), // left out for a new item
        name: z.string().trim().min(1, "Give every assessment a name").max(60),
        type: z.enum(ITEM_TYPES),
        outOf: z.number().int("Marks must be whole numbers").min(1, "Marks must be at least 1").max(1000),
        weight: z.number().min(1, "Every weight must be at least 1%").max(100),
      }),
    )
    .min(1, "Add at least one assessment")
    .max(12, "A unit can have at most 12 assessments"),
  copyToEmpty: z.boolean(), // also use them for the programme's units that have none yet
});

const marksSchema = z.object({
  rows: z
    .array(
      z.object({
        traineeId: z.string(),
        // By item id. A null score with absent false clears the mark.
        marks: z.record(z.string(), z.object({ score: z.number().nullable(), absent: z.boolean() })),
        comment: z.string().trim().max(500, "A comment can be at most 500 characters"),
      }),
    )
    .min(1, "There is nothing to save")
    .max(1000),
});

const importSchema = z.object({ csv: z.string().min(1, "Choose a CSV file"), dryRun: z.boolean() });

// ---------- Who may do what ----------

async function findCohort(id: unknown) {
  const cohort = await Cohort.findById(id).catch(() => null);
  const programme = cohort && (await Programme.findById(cohort.programme));
  if (!cohort || !programme) throw new ApiError(404, "Cohort not found.");
  return { cohort, programme, name: cohortName(cohort, programme.code) };
}

function seesCohort(user: UserDoc, cohort: { coordinator?: unknown } | null | undefined) {
  return isPrincipal(user) || (user.role === "staff" && Boolean(cohort?.coordinator) && String(cohort?.coordinator) === user.id);
}

// One unit in one cohort, and whether this person may enter its marks or only look.
async function openUnit(params: { cohortId?: unknown; unitId?: unknown }, user: UserDoc, toEnter: boolean) {
  const { cohort, name } = await findCohort(params.cohortId);
  const unit = await Unit.findOne({ _id: params.unitId, programme: cohort.programme } as Record<string, unknown>).catch(() => null);
  if (!unit) throw new ApiError(404, "That unit is not in this cohort's programme.");
  const canEnter = user.role === "admin" || Boolean(await UnitTrainer.exists({ cohort: cohort._id, unit: unit._id, trainer: user._id }));
  if (toEnter && !canEnter) throw new ApiError(403, "Only this unit's trainer or an admin can change its marks.");
  if (!canEnter && !seesCohort(user, cohort)) throw new ApiError(403, "You don't train this unit in this cohort.");
  return { cohort, unit, canEnter, name, label: `${name}: ${unit.name}` };
}

// ---------- Rules ----------

router.get("/rules", staffOnly, async (_req, res) => {
  res.json(await loadRules());
});

// Released results keep the rules they were decided by; only results released later use the new ones.
router.put("/rules", adminOnly, async (req, res) => {
  const rules = rulesSchema.parse(req.body);
  rules.bands.sort((a, b) => b.min - a.min);
  await AssessmentRules.findOneAndUpdate({}, rules, { upsert: true });
  res.json({ message: "Assessment rules saved." });
});

// ---------- A unit's assessment items ----------

router.get("/units/:unitId", staffOnly, async (req, res) => {
  const unit = await Unit.findById(req.params.unitId).catch(() => null);
  const programme = unit && (await Programme.findById(unit.programme));
  if (!unit || !programme) throw new ApiError(404, "Unit not found.");
  const emptyUnits = await Unit.countDocuments({ programme: programme._id, _id: { $ne: unit._id }, "items.0": { $exists: false } });
  res.json({ unit: unitView(unit), programmeId: programme.id, programmeName: programme.name, items: itemsOf(unit), emptyUnits });
});

router.put("/units/:unitId", adminOnly, async (req, res) => {
  const { items, copyToEmpty } = itemsSchema.parse(req.body);
  const unit = await Unit.findById(req.params.unitId).catch(() => null);
  if (!unit) throw new ApiError(404, "Unit not found.");

  const total = items.reduce((sum, item) => sum + item.weight, 0);
  if (Math.abs(total - 100) > 0.001) throw new ApiError(400, `The weights add up to ${Math.round(total * 100) / 100}%. They must add up to 100%.`);
  // Names are also the column headings of the CSV file, so they must differ as headings too.
  const keys = items.map((item) => columnKey(item.name));
  if (keys.some((key) => !key || FIXED_COLUMNS.includes(key))) throw new ApiError(400, "An assessment needs a name with letters or numbers, other than Name or Comment.");
  if (new Set(keys).size !== keys.length) throw new ApiError(400, "Two assessments have the same name.");

  const before = itemsOf(unit);
  const known = new Set(before.map((item) => item.id));
  if (items.some((item) => item.id && !known.has(item.id)) || new Set(items.flatMap((i) => i.id ?? [])).size !== items.filter((i) => i.id).length) {
    throw new ApiError(409, "This unit's assessments were changed by someone else. Reload the page.");
  }
  // Marks already entered must still fit, whether released or not.
  for (const attempt of await findAttempts({ unit: unit._id })) {
    for (const [itemId, mark] of marksOf(attempt)) {
      const item = items.find((i) => i.id === itemId);
      const old = before.find((i) => i.id === itemId);
      if (!item) throw new ApiError(400, `${old?.name ?? "An assessment"} has marks, so it can't be removed.`);
      if ((mark.score ?? 0) > item.outOf) throw new ApiError(400, `${item.name} has a mark of ${mark.score}, so it can't be out of ${item.outOf}.`);
    }
  }

  unit.set("items", items.map(({ id, ...item }) => (id ? { _id: id, ...item } : item)));
  await unit.save();
  let copied = 0;
  if (copyToEmpty) {
    const others = await Unit.find({ programme: unit.programme, _id: { $ne: unit._id }, "items.0": { $exists: false } });
    for (const other of others) {
      other.set("items", items.map(({ name, type, outOf, weight }) => ({ name, type, outOf, weight })));
      await other.save();
    }
    copied = others.length;
  }
  res.locals.auditLabel = unit.name;
  res.json({ message: copied > 0 ? `Saved, and copied to ${copied} other ${copied === 1 ? "unit" : "units"}.` : "Saved." });
});

// ---------- Mark sheets ----------

router.get("/cohorts/:cohortId/units/:unitId", staffOnly, async (req, res) => {
  const { cohort, unit, canEnter, name } = await openUnit(req.params, req.user!, false);
  const { rules, confirmed } = await loadRules();
  const sheet = await loadSheet(cohort._id, unit);
  res.json({ cohortId: cohort.id, cohortName: name, unit: unitView(unit), items: sheet.items, canEnter, rules, rulesConfirmed: confirmed, rows: sheetView(sheet, rules) });
});

// Saves the rows sent. If one has a problem, none are saved.
router.put("/cohorts/:cohortId/units/:unitId/marks", staffOnly, async (req, res) => {
  const { cohort, unit, label } = await openUnit(req.params, req.user!, true);
  const { rows } = marksSchema.parse(req.body);
  const sheet = await loadSheet(cohort._id, unit);
  if (new Set(rows.map((r) => r.traineeId)).size !== rows.length) throw new ApiError(400, "A trainee appears more than once.");

  const work = rows.map((row) => {
    const entry = sheet.entries.find((e) => String(e.trainee._id) === row.traineeId);
    if (!entry) throw new ApiError(400, "One of the trainees is no longer in this cohort. Reload the page.");
    const marks = new Map(Object.entries(row.marks).map(([id, m]) => [id, m.absent ? { absent: true } : { score: m.score ?? undefined }]));
    const input: MarksInput = { traineeId: row.traineeId, marks, comment: row.comment };
    const problem = checkRow(sheet, entry, input);
    if (problem) throw new ApiError(400, `${personName(entry.trainee)}: ${problem} Nothing was saved.`);
    return { entry, input };
  });
  // All at once: one after another is slow for a big cohort. Every row is tried before any failure is reported.
  const saved = await Promise.allSettled(work.map(({ entry, input }) => saveRow(sheet, entry, input, req.user!._id)));
  const failed = saved.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
  res.locals.auditLabel = label;
  res.json({ message: `Marks saved for ${rows.length} ${rows.length === 1 ? "trainee" : "trainees"}.` });
});

router.post("/cohorts/:cohortId/units/:unitId/import", staffOnly, async (req, res) => {
  const { cohort, unit, label } = await openUnit(req.params, req.user!, true);
  const { csv, dryRun } = importSchema.parse(req.body);
  const result = await importMarks(await loadSheet(cohort._id, unit), csv, dryRun, req.user!._id);
  res.locals.auditLabel = `${label}, ${result.summary.save} trainees`;
  res.json(result);
});

// Shows trainees their results: every one that is fully marked. The rest wait.
router.post("/cohorts/:cohortId/units/:unitId/release", adminOnly, async (req, res) => {
  const { cohort, unit, label } = await openUnit(req.params, req.user!, true);
  const { rules, confirmed } = await loadRules();
  if (!confirmed) throw new ApiError(400, "Check and save the Assessment Rules first. The pass mark is still a placeholder.");
  const sheet = await loadSheet(cohort._id, unit);
  const drafts = sheet.entries.flatMap(({ attempts }) => attempts.at(-1) ?? []).filter((attempt) => !attempt.releasedAt);
  const released = await Promise.all(
    drafts.map(async (attempt) => {
      const result = decide(sheet.items, marksOf(attempt), rules);
      if (!result) return false;
      // Only if the marks are still the ones just read.
      const unchanged = { _id: attempt._id, releasedAt: null, updatedAt: attempt.updatedAt } as Record<string, unknown>;
      return (await Attempt.updateOne(unchanged, { $set: { result, releasedAt: new Date() } })).modifiedCount > 0;
    }),
  );
  const count = released.filter(Boolean).length;
  const waiting = drafts.length - count;
  if (count === 0) throw new ApiError(400, "No trainee has all her marks yet, so there is nothing to release.");
  res.locals.auditLabel = `${label}, ${count} released`;
  const rest = waiting > 0 ? ` ${waiting} still ${waiting === 1 ? "has" : "have"} marks missing.` : "";
  res.json({ message: `Released ${count} ${count === 1 ? "result" : "results"}.${rest}` });
});

// Starts a new attempt for trainees whose latest released result is Not Yet Competent.
router.post("/cohorts/:cohortId/units/:unitId/reassess", staffOnly, async (req, res) => {
  const { cohort, unit, label } = await openUnit(req.params, req.user!, true);
  const { traineeId } = z.object({ traineeId: z.string() }).parse(req.body);
  const sheet = await loadSheet(cohort._id, unit);
  const entry = sheet.entries.find((e) => String(e.trainee._id) === traineeId);
  if (!entry) throw new ApiError(404, "She is not in this cohort.");
  if (hasLeft(entry.trainee.status)) throw new ApiError(400, "She has left the college.");
  const last = entry.attempts.at(-1);
  if (!last?.releasedAt) throw new ApiError(400, "Her last attempt has not been released yet.");
  if (last.result?.outcome === "competent") throw new ApiError(400, "She is already Competent in this unit.");
  await Attempt.create({ trainee: entry.trainee._id, unit: unit._id, cohort: cohort._id, number: last.number + 1, enteredBy: req.user!._id } as Record<string, unknown>).catch((err) => {
    throw err.code === 11000 ? new ApiError(409, "Her reassessment has already been started. Reload the page.") : err;
  });
  res.locals.auditLabel = `${label}, ${traineeLabel(entry.trainee)}`;
  res.status(201).json({ message: `Attempt ${last.number + 1} started for ${personName(entry.trainee)}. Enter her new marks.` });
});

// The attempt, its trainee, and whether it is her latest in the unit.
async function findAttempt(id: unknown) {
  const [attempt] = await findAttempts({ _id: id }).catch(() => []);
  if (!attempt) throw new ApiError(404, "That attempt no longer exists. Reload the page.");
  const [trainee, unit, later] = await Promise.all([
    Trainee.findById(attempt.trainee),
    Unit.findById(attempt.unit),
    Attempt.exists({ trainee: attempt.trainee, unit: attempt.unit, number: { $gt: attempt.number } }),
  ]);
  if (!trainee || !unit) throw new ApiError(404, "That attempt no longer exists. Reload the page.");
  return { attempt, trainee, unit, isLatest: !later, label: `${traineeLabel(trainee)}: ${unit.name}, attempt ${attempt.number}` };
}

// Takes a released result back to correct a mistake. The trainee can't see it until it is released again.
router.post("/attempts/:id/reopen", adminOnly, async (req, res) => {
  const { attempt, trainee, isLatest, label } = await findAttempt(req.params.id);
  if (!attempt.releasedAt) throw new ApiError(400, "This result has not been released.");
  if (!isLatest) throw new ApiError(400, "She has been reassessed since, so this attempt can't be changed.");
  await Attempt.updateOne({ _id: attempt._id }, { $unset: { releasedAt: 1, result: 1 } });
  // The audit log keeps what the result was.
  res.locals.auditLabel = `${label} (was ${attempt.result?.outcome}, ${attempt.result?.overall}%)`;
  res.json({ message: `${personName(trainee)}'s result is open for correction. Release it again when it is right.` });
});

// Cancels a reassessment started by mistake, while it has no marks.
router.delete("/attempts/:id", staffOnly, async (req, res) => {
  const { attempt, trainee, unit, label } = await findAttempt(req.params.id);
  await openUnit({ cohortId: trainee.cohort, unitId: unit._id }, req.user!, true);
  const isEmpty = { _id: attempt._id, number: { $gt: 1 }, releasedAt: null, "marks.0": { $exists: false } } as Record<string, unknown>;
  if ((await Attempt.deleteOne(isEmpty)).deletedCount === 0) throw new ApiError(400, "Only a reassessment with no marks can be cancelled.");
  res.locals.auditLabel = label;
  res.json({ message: "Reassessment cancelled." });
});

// ---------- Results ----------

// GET /api/assessment/waiting — units with marks that are not released yet.
router.get("/waiting", adminOnly, async (_req, res) => {
  const [drafts, { rules, confirmed }] = await Promise.all([findAttempts({ releasedAt: null }), loadRules()]);
  const [trainees, units, cohorts, programmes] = await Promise.all([
    Trainee.find({ _id: { $in: drafts.map((a) => a.trainee) } } as Record<string, unknown>).select("cohort").lean(),
    Unit.find({ _id: { $in: drafts.map((a) => a.unit) } } as Record<string, unknown>).lean(),
    Cohort.find().lean(),
    Programme.find().select("code").lean(),
  ]);
  const cohortOf = new Map(trainees.map((t) => [String(t._id), String(t.cohort)]));
  const unitById = new Map(units.map((u) => [String(u._id), u]));
  const cohortById = new Map(cohorts.map((c) => [String(c._id), c]));
  const codeOf = new Map(programmes.map((p) => [String(p._id), p.code]));

  const rows = new Map<string, { cohortId: string; cohortName: string; unitId: string; unitName: string; unitCode: string; ready: number; incomplete: number }>();
  for (const attempt of drafts) {
    const unit = unitById.get(String(attempt.unit));
    const cohort = cohortById.get(cohortOf.get(String(attempt.trainee)) ?? "");
    if (!unit || !cohort || String(cohort.programme) !== String(unit.programme)) continue; // she changed programme
    const key = `${cohort._id}|${unit._id}`;
    const row = rows.get(key) ?? {
      cohortId: String(cohort._id),
      cohortName: cohortName(cohort, codeOf.get(String(cohort.programme)) ?? ""),
      unitId: String(unit._id),
      unitName: unit.name,
      unitCode: unit.code,
      ready: 0,
      incomplete: 0,
    };
    if (decide(itemsOf(unit), marksOf(attempt), rules)) row.ready++;
    else row.incomplete++;
    rows.set(key, row);
  }
  res.json({
    rulesConfirmed: confirmed,
    rows: [...rows.values()].sort((a, b) => a.cohortName.localeCompare(b.cohortName) || a.unitCode.localeCompare(b.unitCode)),
  });
});

async function cohortReports(id: unknown, user: UserDoc) {
  const { cohort, programme, name } = await findCohort(id);
  if (!seesCohort(user, cohort)) throw new ApiError(403, "Only admins, the principal and this cohort's coordinator can see its results.");
  const trainees = (await findForReport({ cohort: cohort._id })).filter((t) => t.status !== "withdrawn");
  return { cohort, programme, name, reports: await buildReports(trainees, true) };
}

// GET /api/assessment/cohorts/:cohortId/results — the competency grid: every trainee against every unit.
router.get("/cohorts/:cohortId/results", staffOnly, async (req, res) => {
  const { cohort, programme, name, reports } = await cohortReports(req.params.cohortId, req.user!);
  const units = await Unit.find({ programme: programme._id }).sort({ moduleNumber: 1, code: 1 }).lean();
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    modules: programme.modules,
    currentModule: cohort.currentModule,
    units: units.map(unitView),
    trainees: reports.map((r) => ({
      id: r.traineeId,
      name: r.name,
      admissionNo: r.admissionNo,
      // By unit id: her latest released result, and whether newer marks are waiting.
      cells: Object.fromEntries(
        r.units.map(({ unit, attempts, waiting }) => {
          const last = attempts.at(-1);
          return [unit.id, { outcome: last?.result.outcome, overall: last?.result.overall, grade: last?.result.grade, number: last?.number, waiting }];
        }),
      ),
    })),
  });
});

const sendPdf = (res: import("express").Response, pdf: Buffer, name: string) => {
  res.set("Cache-Control", "private, no-store");
  res.set("Content-Disposition", `inline; filename="${name.replace(/[^A-Za-z0-9-]+/g, "-")}.pdf"`);
  res.type("application/pdf").send(pdf);
};

router.get("/cohorts/:cohortId/reports.pdf", staffOnly, async (req, res) => {
  const { name, reports } = await cohortReports(req.params.cohortId, req.user!);
  if (reports.length === 0) throw new ApiError(400, "This cohort has no trainees.");
  sendPdf(res, await progressReportsPdf(reports), `Progress reports ${name}`);
});

// GET /api/assessment/mine — a trainee's released results, or those of a guardian's trainees.
router.get("/mine", requireRole("trainee", "guardian"), async (req, res) => {
  const filter = req.user!.role === "trainee" ? { user: req.user!._id } : { guardians: req.user!._id };
  res.json({ reports: await buildReports(await findForReport(filter), false) });
});

// One trainee's results, for those who may see them.
async function traineeReport(id: unknown, user: UserDoc) {
  const trainee = await Trainee.findById(id).catch(() => null);
  const isStaff = user.role === "admin" || user.role === "staff";
  const isHers = trainee && (String(trainee.user) === user.id || trainee.guardians.some((g) => String(g) === user.id));
  if (!trainee || (!isStaff && !isHers)) throw new ApiError(404, "Trainee not found.");
  if (isStaff && !seesCohort(user, await Cohort.findById(trainee.cohort))) {
    throw new ApiError(403, "Only admins, the principal and her cohort's coordinator can see all her results.");
  }
  const [report] = await buildReports(await findForReport({ _id: trainee._id }), isStaff);
  return report;
}

router.get("/trainees/:id", staffOnly, async (req, res) => {
  res.json({ report: await traineeReport(req.params.id, req.user!) });
});

router.get("/trainees/:id/report.pdf", async (req, res) => {
  const report = await traineeReport(req.params.id, req.user!);
  sendPdf(res, await progressReportsPdf([report]), `Progress report ${report.admissionNo}`);
});

export default router;
