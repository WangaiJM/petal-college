// Registers for each session of a unit, and the attendance worked out from them.
//
// A unit's trainer, the cohort's coordinator and admins take its registers. They see that
// attendance, and the principal sees everyone's. A trainee and her guardians see hers.
import { Router } from "express";
import { z } from "zod";
import { isPrincipal, requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { seesResults } from "../assessment/access.js";
import { traineesAway } from "../attachments/attachment.model.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { UnitTrainer } from "../cohorts/unitTrainer.model.js";
import { holidayOn } from "../events/event.model.js";
import { Programme } from "../programmes/programme.model.js";
import { Unit, unitView, unitsOf } from "../programmes/unit.model.js";
import { DAYS } from "../timetable/lesson.model.js";
import { loadRunningLessons, sessionsOf, weekday } from "../timetable/lessons.js";
import { loadTimetableSettings } from "../timetable/timetableSettings.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import { User, type UserDoc } from "../users/user.model.js";
import { ATTENDANCE_STATUSES, AttendanceSettings, Register, findRegisters, loadMinPercent, type AttendanceStatus, type RegisterRecord } from "./register.model.js";
import { overlaps, tally } from "./tally.js";

const router = Router();
router.use(requireAuth);
const staffOnly = requireRole("admin", "staff");

const date = z.iso.date("Enter a valid date");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter the time, e.g. 08:00");
const sessionSchema = z.object({ cohortId: z.string().min(1, "Pick a cohort"), unitId: z.string().min(1, "Pick a unit"), date, start: time });
const saveSchema = sessionSchema.extend({
  end: time,
  records: z
    .array(
      z.object({
        traineeId: z.string(),
        status: z.enum(ATTENDANCE_STATUSES),
        note: z.string().trim().max(200, "A note can be at most 200 characters"),
      }),
    )
    .min(1, "Mark at least one trainee")
    .max(500),
});
const settingsSchema = z.object({ minPercent: z.number("Enter a percentage").int("Enter a whole percentage").min(0).max(100, "Enter a percentage from 0 to 100") });

// ---------- Who may do what ----------

async function findCohort(id: unknown) {
  const cohort = await Cohort.findById(id).catch(() => null);
  const programme = cohort && (await Programme.findById(cohort.programme));
  if (!cohort || !programme) throw new ApiError(404, "Cohort not found.");
  return { cohort, programme, name: cohortName(cohort, programme.code) };
}

const coordinates = (user: UserDoc, cohort: { coordinator?: unknown }) => user.role === "staff" && Boolean(cohort.coordinator) && String(cohort.coordinator) === user.id;

// The units of a cohort whose registers this person may take: all of them, or a list.
async function unitsToTake(user: UserDoc, cohort: { _id: unknown; coordinator?: unknown }): Promise<"all" | string[]> {
  if (user.role === "admin" || coordinates(user, cohort)) return "all";
  return (await UnitTrainer.find({ cohort: cohort._id, trainer: user._id } as Record<string, unknown>).distinct("unit")).map(String);
}

const includes = (units: "all" | string[], unitId: unknown) => units === "all" || units.includes(String(unitId));

async function openUnit(cohortId: unknown, unitId: unknown, user: UserDoc, toTake: boolean) {
  const { cohort, name } = await findCohort(cohortId);
  const unit = await Unit.findOne({ _id: unitId, programme: cohort.programme } as Record<string, unknown>).catch(() => null);
  if (!unit) throw new ApiError(404, "That unit is not in this cohort's programme.");
  const canTake = includes(await unitsToTake(user, cohort), unit._id);
  if (!canTake && (toTake || !isPrincipal(user))) throw new ApiError(403, "Only this unit's trainer, the cohort's coordinator and admins can take its registers.");
  return { cohort, unit, name, canTake };
}

type TraineeLike = { _id: unknown; firstName: string; middleName?: string | null; lastName: string; admissionNo: string };
const personName = (t: TraineeLike) => [t.firstName, t.middleName, t.lastName].filter(Boolean).join(" ");

// Who took a register. The super admin and deleted accounts have no name here.
async function namesOf(ids: unknown[]) {
  const users = await User.find({ _id: { $in: ids }, isSuperAdmin: { $ne: true } } as Record<string, unknown>).select("firstName lastName").lean();
  return new Map(users.map((u) => [String(u._id), `${u.firstName} ${u.lastName}`]));
}

const tallyOf = (register: RegisterRecord) => tally(register.records.map((r) => r.status));

// ---------- Settings ----------

router.get("/settings", staffOnly, async (_req, res) => {
  res.json({ minPercent: await loadMinPercent() });
});

router.put("/settings", requireRole("admin"), async (req, res) => {
  await AttendanceSettings.updateOne({ key: "main" }, settingsSchema.parse(req.body), { upsert: true });
  res.json({ message: "Saved." });
});

// ---------- Taking registers ----------

// The running cohorts and units whose registers this person may take.
async function myUnits(user: UserDoc) {
  type Row = { _id: unknown; coordinator?: unknown; intakeMonth: number; intakeYear: number; group?: string; currentModule: number; programme: { _id: unknown; code: string } | null };
  const cohorts = (await Cohort.find({ isActive: true }).sort({ intakeYear: -1, intakeMonth: -1, group: 1 }).populate("programme", "code").lean()) as unknown as Row[];
  const [taught, units] = await Promise.all([
    UnitTrainer.find({ trainer: user._id }).lean(),
    Unit.find({ programme: { $in: cohorts.map((c) => c.programme?._id) } } as Record<string, unknown>).sort({ moduleNumber: 1, code: 1 }).lean(),
  ]);
  const trains = new Set(taught.map((t) => `${t.cohort}|${t.unit}`));
  return cohorts
    .map((c) => {
      const all = user.role === "admin" || coordinates(user, c);
      return {
        cohortId: String(c._id),
        cohortName: cohortName(c, c.programme?.code ?? ""),
        currentModule: c.currentModule,
        units: units
          .filter((u) => String(u.programme) === String(c.programme?._id) && (all || trains.has(`${c._id}|${u._id}`)))
          .map((u) => ({ id: String(u._id), name: u.name, code: u.code, moduleNumber: u.moduleNumber })),
      };
    })
    .filter((c) => c.units.length > 0);
}

// GET /api/attendance/day?date= — that day's sessions, with the registers taken so far.
router.get("/day", staffOnly, async (req, res) => {
  const day = date.parse(req.query.date ?? today());
  const cohorts = await myUnits(req.user!);
  const unitOf = new Map(cohorts.flatMap((c) => c.units.map((u) => [`${c.cohortId}|${u.id}`, { cohortName: c.cohortName, unitName: u.name, unitCode: u.code }])));
  const weekdayNo = weekday(day);
  const [lessons, { periods }, registers, holiday] = await Promise.all([
    DAYS.includes(weekdayNo as 1) ? loadRunningLessons({ day: weekdayNo }) : [],
    loadTimetableSettings(),
    findRegisters({ date: day, cohort: { $in: cohorts.map((c) => c.cohortId) } }),
    holidayOn(day),
  ]);
  const names = await namesOf(registers.map((r) => r.takenBy));
  const taken = (r: RegisterRecord) => ({ start: r.start, end: r.end, register: { id: String(r._id), takenByName: names.get(String(r.takenBy)), ...tallyOf(r) } });

  // A register belongs to a lesson of the same unit at about the same time. The rest are listed too:
  // extra sessions, or ones from before the timetable changed.
  const left = registers.filter((r) => unitOf.has(`${r.cohort}|${r.unit}`));
  const planned = sessionsOf(lessons.filter((l) => unitOf.has(`${l.cohortId}|${l.unitId}`)), periods).map((session) => {
    const index = left.findIndex((r) => String(r.cohort) === session.cohortId && String(r.unit) === session.unitId && overlaps(r, session));
    return index < 0 ? session : { ...session, ...taken(left.splice(index, 1)[0]) };
  });
  const extra = left.map((r) => ({ cohortId: String(r.cohort), unitId: String(r.unit), ...unitOf.get(`${r.cohort}|${r.unit}`)!, ...taken(r) }));
  res.json({
    date: day,
    today: today(),
    holiday,
    sessions: [...planned, ...extra].sort((a, b) => a.start.localeCompare(b.start) || a.cohortName.localeCompare(b.cohortName)),
    cohorts,
  });
});

const TRAINEE_FIELDS = "firstName middleName lastName admissionNo status cohort";

// GET /api/attendance/register?cohortId&unitId&date&start — the names, with what is marked already.
router.get("/register", staffOnly, async (req, res) => {
  const query = sessionSchema.parse(req.query);
  const { cohort, unit, name, canTake } = await openUnit(query.cohortId, query.unitId, req.user!, false);
  const [register] = await findRegisters({ cohort: cohort._id, unit: unit._id, date: query.date, start: query.start });
  const recordOf = new Map(register?.records.map((r) => [String(r.trainee), r]));
  // The cohort's trainees now, and anyone marked that day who has since moved or left.
  const trainees = await Trainee.find({ $or: [{ cohort: cohort._id, status: "active" }, { _id: { $in: [...recordOf.keys()] } }] } as Record<string, unknown>)
    .select(TRAINEE_FIELDS)
    .sort({ firstName: 1, lastName: 1 })
    .lean();
  const [names, away] = await Promise.all([namesOf([register?.takenBy]), traineesAway(trainees.map((t) => t._id), query.date)]);
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    unit: unitView(unit),
    date: query.date,
    start: query.start,
    end: register?.end,
    registerId: register && String(register._id),
    takenByName: register && names.get(String(register.takenBy)),
    takenAt: register?.updatedAt,
    canTake,
    trainees: trainees.map((t) => {
      const record = recordOf.get(String(t._id));
      return { id: String(t._id), name: personName(t), admissionNo: t.admissionNo, status: record?.status, note: record?.note ?? "", onAttachment: away.has(String(t._id)) };
    }),
  });
});

// PUT /api/attendance/register — saves the whole register. Trainees left out are not marked.
router.put("/register", staffOnly, async (req, res) => {
  const data = saveSchema.parse(req.body);
  const { cohort, unit, name } = await openUnit(data.cohortId, data.unitId, req.user!, true);
  if (data.date > today()) throw new ApiError(400, "You can't take a register for a day that has not come yet.");
  if (data.date < `${cohort.intakeYear}-01-01`) throw new ApiError(400, "That day is before this cohort started.");
  if (data.end <= data.start) throw new ApiError(400, "The session must end after it starts.");

  const key = { cohort: cohort._id, unit: unit._id, date: data.date, start: data.start };
  const [before] = await findRegisters(key);
  // Two people opening the same session at different start times would count it twice.
  const sameDay = await findRegisters({ cohort: cohort._id, unit: unit._id, date: data.date });
  const other = sameDay.find((r) => r.start !== data.start && overlaps(r, data));
  if (other) throw new ApiError(400, `This unit already has a register for ${other.start} to ${other.end} that day. Correct that one instead.`);

  const allowed = new Set([
    ...(await Trainee.find({ cohort: cohort._id, status: "active" }).distinct("_id")).map(String),
    ...(before?.records.map((r) => String(r.trainee)) ?? []),
  ]);
  const ids = data.records.map((r) => r.traineeId);
  if (ids.some((id) => !allowed.has(id))) throw new ApiError(400, "Someone on the list is not in this cohort any more. Reload the page.");
  if (new Set(ids).size !== ids.length) throw new ApiError(400, "Someone is on the list twice. Reload the page.");

  const records = data.records.map((r) => ({ trainee: r.traineeId, status: r.status, note: r.note || undefined }));
  await Register.updateOne(key, { end: data.end, records, takenBy: req.user!._id }, { upsert: true });
  res.locals.auditLabel = `${name}: ${unit.name}, ${data.date} ${data.start}`;
  const missing = records.filter((r) => r.status === "absent" || r.status === "excused").length;
  res.json({ message: `Register saved: ${records.length - missing} of ${records.length} attended.` });
});

// For a register taken by mistake, e.g. for the wrong unit.
router.delete("/registers/:id", staffOnly, async (req, res) => {
  const register = await Register.findById(req.params.id).catch(() => null);
  if (!register) throw new ApiError(404, "Register not found.");
  const { unit, name } = await openUnit(register.cohort, register.unit, req.user!, true);
  await register.deleteOne();
  res.locals.auditLabel = `${name}: ${unit.name}, ${register.date} ${register.start}`;
  res.json({ message: "Register deleted." });
});

// ---------- Reports ----------

const optionalDate = date.or(z.literal("")).optional();
const rangeSchema = z.object({ from: optionalDate, to: optionalDate });

function dateFilter(query: unknown): Record<string, unknown> {
  const { from, to } = rangeSchema.parse(query);
  if (from && to && from > to) throw new ApiError(400, "The first day must be before the last.");
  return from || to ? { date: { ...(from && { $gte: from }), ...(to && { $lte: to }) } } : {};
}

// The statuses in these registers, by trainee.
function byTrainee(registers: RegisterRecord[]) {
  const found = new Map<string, { unitId: string; status: AttendanceStatus }[]>();
  for (const register of registers) {
    for (const r of register.records) {
      const own = found.get(String(r.trainee)) ?? [];
      own.push({ unitId: String(register.unit), status: r.status });
      found.set(String(r.trainee), own);
    }
  }
  return found;
}

// GET /api/attendance/cohorts/:id?from&to — every trainee's attendance in each unit.
router.get("/cohorts/:id", staffOnly, async (req, res) => {
  const { cohort, programme, name } = await findCohort(req.params.id);
  const visible = seesResults(req.user!, cohort) ? "all" : await unitsToTake(req.user!, cohort);
  if (visible !== "all" && visible.length === 0) throw new ApiError(403, "You don't train a unit in this cohort.");
  const [allUnits, minPercent, found] = await Promise.all([unitsOf(programme._id), loadMinPercent(), findRegisters({ cohort: cohort._id, ...dateFilter(req.query) })]);
  const registers = found.filter((r) => includes(visible, r.unit));
  const marks = byTrainee(registers);
  const trainees = await Trainee.find({ $or: [{ cohort: cohort._id, status: { $in: ["active", "deferred"] } }, { _id: { $in: [...marks.keys()] } }] } as Record<string, unknown>)
    .select(TRAINEE_FIELDS)
    .sort({ firstName: 1, lastName: 1 })
    .lean();
  const units = allUnits.filter((u) => includes(visible, u._id));
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    modules: programme.modules,
    currentModule: cohort.currentModule,
    minPercent,
    units: units.map((u) => ({ ...unitView(u), sessions: registers.filter((r) => String(r.unit) === String(u._id)).length })),
    trainees: trainees.map((t) => {
      const own = marks.get(String(t._id)) ?? [];
      const cells = units.map((u) => [String(u._id), tally(own.filter((m) => m.unitId === String(u._id)).map((m) => m.status))] as const);
      return {
        id: String(t._id),
        name: personName(t),
        admissionNo: t.admissionNo,
        inCohort: String(t.cohort) === cohort.id && t.status === "active",
        cells: Object.fromEntries(cells.filter(([, cell]) => cell.sessions > 0)),
      };
    }),
  });
});

// GET /api/attendance/cohorts/:id/units/:unitId — the registers of one unit, newest first.
router.get("/cohorts/:id/units/:unitId", staffOnly, async (req, res) => {
  const { cohort, unit, name, canTake } = await openUnit(req.params.id, req.params.unitId, req.user!, false);
  const [registers, minPercent] = await Promise.all([findRegisters({ cohort: cohort._id, unit: unit._id }), loadMinPercent()]);
  const marks = byTrainee(registers);
  const [names, trainees] = await Promise.all([
    namesOf(registers.map((r) => r.takenBy)),
    Trainee.find({ _id: { $in: [...marks.keys()] } }).select(TRAINEE_FIELDS).sort({ firstName: 1, lastName: 1 }).lean(),
  ]);
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    unit: unitView(unit),
    minPercent,
    canTake,
    registers: registers.map((r) => ({ id: String(r._id), date: r.date, start: r.start, end: r.end, takenByName: names.get(String(r.takenBy)), ...tallyOf(r) })),
    trainees: trainees.map((t) => ({ id: String(t._id), name: personName(t), admissionNo: t.admissionNo, ...tally(marks.get(String(t._id))!.map((m) => m.status)) })),
  });
});

// One trainee's attendance, in every cohort she has been in.
async function traineeAttendance(trainee: TraineeLike, mayShow: (r: RegisterRecord) => boolean = () => true) {
  const [found, minPercent] = await Promise.all([findRegisters({ "records.trainee": trainee._id }), loadMinPercent()]);
  const own = found.filter(mayShow).map((register) => ({ register, record: register.records.find((r) => String(r.trainee) === String(trainee._id))! }));
  const units = await Unit.find({ _id: { $in: own.map((o) => o.register.unit) } } as Record<string, unknown>).sort({ moduleNumber: 1, code: 1 }).lean();
  const unitName = new Map(units.map((u) => [String(u._id), u.name]));
  return {
    traineeId: String(trainee._id),
    name: personName(trainee),
    admissionNo: trainee.admissionNo,
    minPercent,
    overall: tally(own.map((o) => o.record.status)),
    units: units.map((u) => ({ unit: unitView(u), ...tally(own.filter((o) => String(o.register.unit) === String(u._id)).map((o) => o.record.status)) })),
    // Sessions she was simply present in are only counted.
    notPresent: own
      .filter((o) => o.record.status !== "present")
      .map(({ register: r, record }) => ({ id: String(r._id), date: r.date, start: r.start, end: r.end, unitName: unitName.get(String(r.unit)) ?? "", status: record.status, note: record.note })),
  };
}

router.get("/mine", requireRole("trainee", "guardian"), async (req, res) => {
  const filter = req.user!.role === "trainee" ? { user: req.user!._id } : { guardians: req.user!._id };
  const trainees = await Trainee.find(filter as Record<string, unknown>).sort({ firstName: 1 });
  res.json({ reports: await Promise.all(trainees.map((t) => traineeAttendance(t))) });
});

router.get("/trainees/:id", staffOnly, async (req, res) => {
  const user = req.user!;
  const trainee = await Trainee.findById(req.params.id).catch(() => null);
  if (!trainee) throw new ApiError(404, "Trainee not found.");
  if (seesResults(user, await Cohort.findById(trainee.cohort))) {
    res.json({ report: await traineeAttendance(trainee) });
    return;
  }
  // A trainer sees only what she did in the units they train.
  const taught = new Set((await UnitTrainer.find({ trainer: user._id }).lean()).map((t) => `${t.cohort}|${t.unit}`));
  const report = await traineeAttendance(trainee, (r) => taught.has(`${r.cohort}|${r.unit}`));
  if (report.overall.sessions === 0) throw new ApiError(403, "You don't train this trainee.");
  res.json({ report });
});

export default router;
