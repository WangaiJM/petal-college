// CDACC registration and official results: assessment series, who is ready, who is registered for
// what, the results CDACC gave, and certificates.
//
// Admins do all of it. The principal and a cohort's coordinator can look at its trainees. A trainee
// and her guardians see what she is registered for, her official results and her certificates.
// Nothing is sent to CDACC: an admin types the list into CDACC's portal and records that here.
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { seesResults } from "../assessment/access.js";
import { personName } from "../assessment/markSheet.js";
import { auditEvent } from "../audit/audit.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { findCohort } from "../portfolio/access.js";
import { Programme } from "../programmes/programme.model.js";
import { Unit, unitView, unitsOf } from "../programmes/unit.model.js";
import { Trainee, traineeLabel, type TraineeRecord } from "../trainees/trainee.model.js";
import { CERTIFICATE_KINDS, Certificate, certificateView, type CertificateRecord } from "./certificate.model.js";
import { loadReadiness } from "./cohortReadiness.js";
import { Entry, OFFICIAL_OUTCOMES, findEntries } from "./entry.model.js";
import { officialRecords } from "./officialRecord.js";
import { DETAIL_KEYS } from "./readiness.js";
import { Series, seriesView, type SeriesRecord } from "./series.model.js";
import { RegistrationChecks, loadChecks } from "./settings.model.js";

const router = Router();
router.use(requireAuth);
const staffOnly = requireRole("admin", "staff");
const adminOnly = requireRole("admin");

const text = (max: number) => z.string().trim().max(max, `At most ${max} characters`);
const day = z.iso.date("Enter a valid date");
const dayOrEmpty = day.or(z.literal(""));
const pastDay = day.refine((d) => d <= today(), "The date can't be in the future");

// Whole forms are sent each time. "" means empty.
const seriesSchema = z
  .object({ name: text(80).min(1, "Give the series a name"), opens: dayOrEmpty, closes: day, starts: dayOrEmpty, ends: dayOrEmpty, note: text(500) })
  .refine((s) => !s.opens || s.opens <= s.closes, { message: "Registration can't close before it opens", path: ["closes"] })
  .refine((s) => !s.starts || !s.ends || s.starts <= s.ends, { message: "The assessment can't end before it starts", path: ["ends"] });

const checksSchema = z.object({ details: z.array(z.enum(DETAIL_KEYS)), competent: z.boolean(), portfolio: z.boolean(), fees: z.boolean().optional() });

const addSchema = z.object({
  cohortId: z.string(),
  picks: z.array(z.object({ traineeId: z.string(), unitId: z.string() })).min(1, "Tick at least one unit").max(3000),
  allowNotReady: z.boolean(),
});
const ids = z.array(z.string()).min(1, "Tick at least one row").max(3000);
const registerSchema = z.object({ ids, registeredOn: pastDay.or(z.literal("")) }); // "" takes it back
const removeSchema = z.object({ ids });

const outcome = z.enum(OFFICIAL_OUTCOMES).or(z.literal("")); // "" is no result
const resultsSchema = z.object({
  resultOn: pastDay,
  // `before` is the outcome the page showed, so that two people can't undo each other's work.
  rows: z.array(z.object({ id: z.string(), before: outcome, outcome, grade: text(40) })).min(1, "There is nothing to save").max(3000),
});

const certificateSchema = z
  .object({
    kind: z.enum(CERTIFICATE_KINDS),
    course: text(150).min(1, "Enter the course as printed on the certificate"),
    number: text(60),
    receivedOn: pastDay,
    collectedOn: pastDay.or(z.literal("")),
    collectedBy: text(100),
    note: text(300),
  })
  .refine((c) => !c.collectedOn || c.collectedOn >= c.receivedOn, { message: "It can't be collected before it was received", path: ["collectedOn"] })
  .refine((c) => !c.collectedBy || c.collectedOn, { message: "Enter the day it was collected", path: ["collectedOn"] });

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// Empty texts become undefined, which removes the field.
const orUndefined = (data: Record<string, string>) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value || undefined]));

async function findSeries(id: unknown) {
  const series = await Series.findById(id).catch(() => null);
  if (!series) throw new ApiError(404, "Assessment series not found.");
  return series;
}

async function checkNameFree(name: string, exceptId?: string) {
  const all = await Series.find().select("name").lean();
  if (all.some((s) => s.name.toLowerCase() === name.toLowerCase() && String(s._id) !== exceptId)) throw new ApiError(409, `There is already a series called ${name}.`);
}

// ---------- Readiness checks ----------

router.get("/checks", adminOnly, async (_req, res) => {
  res.json(await loadChecks());
});

router.put("/checks", adminOnly, async (req, res) => {
  await RegistrationChecks.findOneAndUpdate({}, checksSchema.parse(req.body), { upsert: true });
  res.json({ message: "Registration checks saved." });
});

// ---------- Series ----------

router.get("/series", adminOnly, async (_req, res) => {
  const [series, counts] = await Promise.all([
    Series.find().sort({ closes: -1 }).lean(),
    Entry.aggregate<{ _id: unknown; total: number; registered: number; results: number }>([
      {
        $group: {
          _id: "$series",
          total: { $sum: 1 },
          registered: { $sum: { $cond: [{ $gt: ["$registeredOn", null] }, 1, 0] } },
          results: { $sum: { $cond: [{ $gt: ["$outcome", null] }, 1, 0] } },
        },
      },
    ]),
  ]);
  const countOf = new Map(counts.map((c) => [String(c._id), c]));
  res.json({
    today: today(),
    series: series.map((s) => {
      const count = countOf.get(String(s._id)) ?? { total: 0, registered: 0, results: 0 };
      return { ...seriesView(s), toRegister: count.total - count.registered, awaiting: count.registered - count.results, results: count.results };
    }),
  });
});

router.post("/series", adminOnly, async (req, res) => {
  const data = seriesSchema.parse(req.body);
  await checkNameFree(data.name);
  const series = await Series.create(orUndefined(data));
  res.locals.auditLabel = data.name;
  res.status(201).json({ id: series.id, message: `${data.name} added.` });
});

router.put("/series/:id", adminOnly, async (req, res) => {
  const data = seriesSchema.parse(req.body);
  const series = await findSeries(req.params.id);
  await checkNameFree(data.name, series.id);
  for (const [key, value] of Object.entries(orUndefined(data))) series.set(key, value); // one at a time, so empty ones are cleared
  await series.save();
  res.locals.auditLabel = data.name;
  res.json({ message: `${data.name} saved.` });
});

router.delete("/series/:id", adminOnly, async (req, res) => {
  const series = await findSeries(req.params.id);
  if (await Entry.exists({ series: series._id })) throw new ApiError(400, "Trainees are entered in this series, so it can't be deleted.");
  await series.deleteOne();
  res.locals.auditLabel = series.name;
  res.json({ message: `${series.name} deleted.` });
});

type SeriesTrainee = Omit<TraineeRecord, "cohort"> & { cohort?: unknown };

// Everyone entered in a series, by cohort, name and unit.
async function seriesRows(seriesId: unknown) {
  const entries = await findEntries({ series: seriesId });
  const [trainees, units, cohorts, programmes] = await Promise.all([
    Trainee.find({ _id: { $in: entries.map((e) => e.trainee) } } as Record<string, unknown>).lean() as unknown as Promise<SeriesTrainee[]>,
    Unit.find({ _id: { $in: entries.map((e) => e.unit) } } as Record<string, unknown>).lean(),
    Cohort.find({ _id: { $in: entries.map((e) => e.cohort) } } as Record<string, unknown>).lean(),
    Programme.find().select("name code level").lean(),
  ]);
  const traineeById = new Map(trainees.map((t) => [String(t._id), t]));
  const unitById = new Map(units.map((u) => [String(u._id), u]));
  const cohortById = new Map(cohorts.map((c) => [String(c._id), c]));
  const programmeById = new Map(programmes.map((p) => [String(p._id), p]));
  return entries
    .flatMap((entry) => {
      const trainee = traineeById.get(String(entry.trainee));
      const unit = unitById.get(String(entry.unit));
      const cohort = cohortById.get(String(entry.cohort));
      const programme = programmeById.get(String(cohort?.programme));
      if (!trainee || !unit || !cohort || !programme) return [];
      return { entry, trainee, unit, programme, cohortId: String(cohort._id), cohortName: cohortName(cohort, programme.code), name: personName(trainee) };
    })
    .sort((a, b) => a.cohortName.localeCompare(b.cohortName) || a.name.localeCompare(b.name) || a.unit.moduleNumber - b.unit.moduleNumber || a.unit.code.localeCompare(b.unit.code));
}

router.get("/series/:id", adminOnly, async (req, res) => {
  const series = await findSeries(req.params.id);
  const [rows, cdacc, cohorts] = await Promise.all([seriesRows(series._id), Programme.find({ type: "cdacc" }).select("code").lean(), Cohort.find({ isActive: true }).lean()]);
  const codeOf = new Map(cdacc.map((p) => [String(p._id), p.code]));
  res.json({
    today: today(),
    series: seriesView(series as SeriesRecord),
    // Where trainees can be added from.
    cohorts: cohorts
      .flatMap((c) => (codeOf.has(String(c.programme)) ? { id: String(c._id), name: cohortName(c, codeOf.get(String(c.programme))!) } : []))
      .sort((a, b) => a.name.localeCompare(b.name)),
    rows: rows.map((r) => ({
      id: String(r.entry._id),
      traineeId: String(r.trainee._id),
      name: r.name,
      admissionNo: r.trainee.admissionNo,
      cdaccRegNo: r.trainee.cdaccRegNo,
      withdrawn: r.trainee.status === "withdrawn",
      cohortId: r.cohortId,
      cohortName: r.cohortName,
      unitName: r.unit.name,
      unitCode: r.unit.code,
      registeredOn: r.entry.registeredOn,
      outcome: r.entry.outcome,
      grade: r.entry.grade,
      resultOn: r.entry.resultOn,
    })),
  });
});

const ID_TYPE_NAMES: Record<string, string> = { "national-id": "National ID", "birth-certificate": "Birth certificate", passport: "Passport" };

// GET /api/cdacc/series/:id/export?cohortId=...&only=to-register — what to type into CDACC's portal,
// one row for each trainee and unit. CDACC's real columns are not confirmed: change them here.
// It holds ID numbers, so each download is written in the audit log.
router.get("/series/:id/export", adminOnly, async (req, res) => {
  const series = await findSeries(req.params.id);
  const { cohortId, only } = req.query;
  const rows = (await seriesRows(series._id)).filter((r) => (!cohortId || r.cohortId === cohortId) && (only !== "to-register" || !r.entry.registeredOn));
  auditEvent({ action: "cdacc-export", area: "cdacc", user: req.user, label: `${series.name}, ${plural(rows.length, "row")}`, ip: req.ip });
  res.set("Cache-Control", "no-store");
  res.json({
    header: ["CDACC registration no", "Admission no", "Surname", "First name", "Middle name", "Date of birth", "ID type", "ID number", "Phone", "Email", "Course", "Level", "Unit code", "Unit", "Module", "Registered on"],
    rows: rows.map(({ trainee: t, unit, programme, entry }) => [
      t.cdaccRegNo, t.admissionNo, t.lastName, t.firstName, t.middleName, t.dateOfBirth, ID_TYPE_NAMES[t.idType ?? ""], t.idNumber, t.phone, t.email,
      programme.name, programme.level, unit.code, unit.name, unit.moduleNumber, entry.registeredOn,
    ].map((value) => String(value ?? ""))),
  });
});

// ---------- Registering ----------

// GET /api/cdacc/cohorts/:cohortId — the cohort's trainees against its units.
router.get("/cohorts/:cohortId", staffOnly, async (req, res) => {
  const { cohort, programme, name } = await findCohort(req.params.cohortId);
  if (!seesResults(req.user!, cohort)) throw new ApiError(403, "Only admins, the principal and this cohort's coordinator can see its CDACC registration.");
  const units = await unitsOf(programme._id);
  const [trainees, allSeries] = await Promise.all([loadReadiness(cohort._id, units), Series.find().sort({ closes: 1 }).lean()]);
  const seriesName = new Map(allSeries.map((s) => [String(s._id), s.name]));
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    isCdacc: programme.type === "cdacc",
    modules: programme.modules,
    currentModule: cohort.currentModule,
    units: units.map(unitView),
    // Those still taking registrations, for admins to add trainees to.
    openSeries: req.user!.role === "admin" ? allSeries.filter((s) => s.closes >= today()).map(seriesView) : [],
    trainees: trainees.map(({ units: cells, ...t }) => ({
      ...t,
      cells: Object.fromEntries(
        cells.map(({ unitId, problems, blocked, entry }) => [
          unitId,
          { problems, blocked, entry: entry && { seriesName: seriesName.get(String(entry.series)) ?? "", registeredOn: entry.registeredOn, outcome: entry.outcome } },
        ]),
      ),
    })),
  });
});

// Puts trainees on a series' list. All are checked again here first.
router.post("/series/:id/entries", adminOnly, async (req, res) => {
  const { cohortId, picks, allowNotReady } = addSchema.parse(req.body);
  const series = await findSeries(req.params.id);
  if (series.closes < today()) throw new ApiError(400, `Registration for ${series.name} has closed. If CDACC extended it, change its closing date first.`);
  const { cohort, programme, name } = await findCohort(cohortId);
  if (programme.type !== "cdacc") throw new ApiError(400, `${programme.name} is one of the college's own courses, not a CDACC one.`);

  const units = await unitsOf(programme._id);
  const unitName = new Map(units.map((u) => [String(u._id), u.name]));
  const trainees = new Map((await loadReadiness(cohort._id, units)).map((t) => [t.id, t]));
  const unique = new Map(picks.map((p) => [`${p.traineeId}|${p.unitId}`, p]));
  let notReady = 0;
  for (const { traineeId, unitId } of unique.values()) {
    const trainee = trainees.get(traineeId);
    const cell = trainee?.units.find((u) => u.unitId === unitId);
    if (!trainee || !cell) throw new ApiError(409, "The cohort's trainees or units have changed. Reload the page.");
    if (cell.blocked) throw new ApiError(409, `${trainee.name}, ${unitName.get(unitId)}: ${cell.blocked}`);
    if (trainee.missingDetails.length > 0 || cell.problems.length > 0) notReady++;
  }
  if (notReady > 0 && !allowNotReady) throw new ApiError(400, `${notReady} of ${plural(unique.size, "entry", "entries")} ${notReady === 1 ? "is" : "are"} not ready.`);

  try {
    await Entry.insertMany([...unique.values()].map((p) => ({ series: series._id, cohort: cohort._id, trainee: p.traineeId, unit: p.unitId })));
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ApiError(409, "Someone else added some of these a moment ago. Reload the page.");
    throw err;
  }
  res.locals.auditLabel = `${series.name}: ${name}, ${unique.size} added${notReady > 0 ? `, ${notReady} not ready` : ""}`;
  res.status(201).json({ message: `${plural(unique.size, "entry", "entries")} added to ${series.name}.` });
});

// The ticked rows of a series, or an error if any has gone.
async function pickedEntries(seriesId: unknown, wanted: string[]) {
  const byId = new Map((await findEntries({ series: seriesId })).map((e) => [String(e._id), e]));
  return [...new Set(wanted)].map((id) => {
    const entry = byId.get(id);
    if (!entry) throw new ApiError(409, "Some of these entries were removed by someone else. Reload the page.");
    return entry;
  });
}

// Records that they have been entered in CDACC's portal, or takes that back.
router.post("/series/:id/register", adminOnly, async (req, res) => {
  const { ids: wanted, registeredOn } = registerSchema.parse(req.body);
  const series = await findSeries(req.params.id);
  const entries = await pickedEntries(series._id, wanted);
  if (!registeredOn && entries.some((e) => e.outcome)) throw new ApiError(400, "Some of these have an official result, so they must stay registered.");
  const filter = { _id: { $in: entries.map((e) => e._id) }, ...(registeredOn ? {} : { outcome: null }) } as Record<string, unknown>;
  await Entry.updateMany(filter, registeredOn ? { $set: { registeredOn } } : { $unset: { registeredOn: 1 } });
  res.locals.auditLabel = `${series.name}: ${plural(entries.length, "entry", "entries")} ${registeredOn ? "registered" : "not registered"}`;
  res.json({ message: `${plural(entries.length, "entry", "entries")} marked as ${registeredOn ? "registered with CDACC" : "still to register"}.` });
});

// Takes them off the list. Those already registered must be marked as not registered first.
router.post("/series/:id/remove", adminOnly, async (req, res) => {
  const { ids: wanted } = removeSchema.parse(req.body);
  const series = await findSeries(req.params.id);
  const entries = await pickedEntries(series._id, wanted);
  if (entries.some((e) => e.registeredOn)) throw new ApiError(400, "Some of these are registered with CDACC. Mark them as still to register first.");
  const { deletedCount } = await Entry.deleteMany({ _id: { $in: entries.map((e) => e._id) }, registeredOn: null } as Record<string, unknown>);
  res.locals.auditLabel = `${series.name}: ${plural(deletedCount, "entry", "entries")}`;
  res.json({ message: `${plural(deletedCount, "entry", "entries")} removed from the list.` });
});

// ---------- Official results ----------

router.put("/series/:id/results", adminOnly, async (req, res) => {
  const { resultOn, rows } = resultsSchema.parse(req.body);
  const series = await findSeries(req.params.id);
  const entries = await pickedEntries(series._id, rows.map((r) => r.id));
  if (entries.some((e) => !e.registeredOn)) throw new ApiError(400, "A trainee must be marked as registered with CDACC before she can have a result.");

  const saved = await Promise.all(
    rows.map((row) => {
      const unchanged = { _id: row.id, registeredOn: { $ne: null }, outcome: row.before || null } as Record<string, unknown>;
      const change = row.outcome
        ? { $set: { outcome: row.outcome, resultOn, ...(row.grade ? { grade: row.grade } : {}) }, ...(row.grade ? {} : { $unset: { grade: 1 } }) }
        : { $unset: { outcome: 1, grade: 1, resultOn: 1 } };
      return Entry.updateOne(unchanged, change as Record<string, unknown>);
    }),
  );
  const count = saved.filter((s) => s.matchedCount > 0).length;
  res.locals.auditLabel = `${series.name}: ${plural(count, "result")}`;
  const missed = rows.length - count;
  if (count === 0) throw new ApiError(409, "Someone else changed these results a moment ago. Reload the page.");
  res.json({ message: `${plural(count, "result")} saved.${missed > 0 ? ` ${missed} not saved, because someone else had just changed them.` : ""}` });
});

// GET /api/cdacc/mine — a trainee's own, or those of a guardian's trainees.
router.get("/mine", requireRole("trainee", "guardian"), async (req, res) => {
  const filter = req.user!.role === "trainee" ? { user: req.user!._id } : { guardians: req.user!._id };
  const trainees = await Trainee.find(filter as Record<string, unknown>).select("firstName middleName lastName admissionNo status cdaccRegNo").sort({ firstName: 1 }).lean();
  const recordOf = await officialRecords(trainees.map((t) => t._id), false);
  res.json({ trainees: trainees.map((t) => ({ traineeId: String(t._id), name: personName(t), admissionNo: t.admissionNo, cdaccRegNo: t.cdaccRegNo ?? undefined, ...recordOf(t._id) })) });
});

async function findTrainee(id: unknown) {
  const trainee = await Trainee.findById(id).catch(() => null);
  if (!trainee) throw new ApiError(404, "Trainee not found.");
  return trainee;
}

router.get("/trainees/:id", staffOnly, async (req, res) => {
  const trainee = await findTrainee(req.params.id);
  if (!seesResults(req.user!, await Cohort.findById(trainee.cohort))) {
    throw new ApiError(403, "Only admins, the principal and her cohort's coordinator can see her official results.");
  }
  res.json((await officialRecords([trainee._id], true))(trainee._id));
});

// ---------- Certificates ----------

async function checkNumberFree(number: string, exceptId?: string) {
  if (!number) return;
  const other = await Certificate.findOne({ number: number.toUpperCase() });
  if (other && other.id !== exceptId) throw new ApiError(409, `Certificate number ${other.number} is already recorded for another certificate.`);
}

async function findCertificate(id: unknown) {
  const certificate = await Certificate.findById(id).catch(() => null);
  const trainee = certificate && (await Trainee.findById(certificate.trainee));
  if (!certificate || !trainee) throw new ApiError(404, "Certificate not found.");
  return { certificate, label: traineeLabel(trainee) };
}

router.get("/certificates", adminOnly, async (_req, res) => {
  const certificates = (await Certificate.find().sort({ receivedOn: -1 }).lean()) as unknown as CertificateRecord[];
  const trainees = await Trainee.find({ _id: { $in: certificates.map((c) => c.trainee) } } as Record<string, unknown>).select("firstName middleName lastName admissionNo status phone").lean();
  const byId = new Map(trainees.map((t) => [String(t._id), t]));
  res.json({
    certificates: certificates.flatMap((c) => {
      const t = byId.get(String(c.trainee));
      return t ? { ...certificateView(c, true), traineeId: String(t._id), name: personName(t), admissionNo: t.admissionNo, phone: t.phone ?? undefined } : [];
    }),
  });
});

router.post("/trainees/:id/certificates", adminOnly, async (req, res) => {
  const data = certificateSchema.parse(req.body);
  const trainee = await findTrainee(req.params.id);
  await checkNumberFree(data.number);
  await Certificate.create({ ...orUndefined(data), trainee: trainee._id });
  res.locals.auditLabel = traineeLabel(trainee);
  res.status(201).json({ message: "Certificate recorded." });
});

router.put("/certificates/:id", adminOnly, async (req, res) => {
  const data = certificateSchema.parse(req.body);
  const { certificate, label } = await findCertificate(req.params.id);
  await checkNumberFree(data.number, certificate.id);
  for (const [key, value] of Object.entries(orUndefined(data))) certificate.set(key, value);
  await certificate.save();
  res.locals.auditLabel = label;
  res.json({ message: "Certificate saved." });
});

// For records made by mistake.
router.delete("/certificates/:id", adminOnly, async (req, res) => {
  const { certificate, label } = await findCertificate(req.params.id);
  await certificate.deleteOne();
  res.locals.auditLabel = `${label}, ${certificate.number ?? certificate.course}`;
  res.json({ message: "Certificate record deleted." });
});

export default router;
