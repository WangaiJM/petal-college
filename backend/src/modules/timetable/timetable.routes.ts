// The weekly timetable of each cohort, and the college's periods and rooms.
// Admins edit both. Staff can look at any cohort's; trainees and guardians only at their own.
import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { sendPdf } from "../../services/pdf.js";
import { ApiError } from "../../utils/ApiError.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { UnitTrainer } from "../cohorts/unitTrainer.model.js";
import { Programme } from "../programmes/programme.model.js";
import { Unit, unitView, unitsOf } from "../programmes/unit.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import type { UserDoc } from "../users/user.model.js";
import { DAYS, DAY_NAMES, Lesson } from "./lesson.model.js";
import { findClashes, loadLessons, loadRunningLessons } from "./lessons.js";
import { timetablePdf, type TimetableSheet } from "./timetablePdf.js";
import { TimetableSettings, loadTimetableSettings } from "./timetableSettings.model.js";

const router = Router();
router.use(requireAuth);
const staffOnly = requireRole("admin", "staff");
const adminOnly = requireRole("admin");

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter every time, e.g. 08:00");
const settingsSchema = z.object({
  periods: z
    .array(
      z.object({
        id: z.string().optional(), // left out for a new one
        name: z.string().trim().min(1, "Every period needs a name").max(40),
        start: time,
        end: time,
        isBreak: z.boolean(),
      }),
    )
    .min(1, "Add at least one period")
    .max(20, "A day can have at most 20 periods"),
  rooms: z.array(z.object({ id: z.string().optional(), name: z.string().trim().min(1, "Every room needs a name").max(40) })).max(100),
});

const lessonSchema = z.object({
  day: z.number().refine((d) => DAYS.includes(d as 1), "Pick a day from Monday to Friday"),
  periodId: z.string().min(1, "Pick a period"),
  unitId: z.string(), // "" clears the lesson
  roomId: z.string(), // "" means no room
});

async function findCohort(id: unknown) {
  const cohort = await Cohort.findById(id).catch(() => null);
  const programme = cohort && (await Programme.findById(cohort.programme));
  if (!cohort || !programme) throw new ApiError(404, "Cohort not found.");
  return { cohort, programme, name: cohortName(cohort, programme.code) };
}

// ---------- Periods and rooms ----------

router.get("/settings", staffOnly, async (_req, res) => {
  res.json(await loadTimetableSettings());
});

// Saves both whole lists. Anything with a known id keeps it, so its lessons stay where they are.
router.put("/settings", adminOnly, async (req, res) => {
  const data = settingsSchema.parse(req.body);
  const before = await loadTimetableSettings();
  const idFor = (known: { id: string }[], id?: string) => new Types.ObjectId(known.some((k) => k.id === id) ? id : undefined);

  const periods = data.periods.map(({ id, ...p }) => ({ ...p, _id: idFor(before.periods, id) })).sort((a, b) => a.start.localeCompare(b.start));
  periods.forEach((p, i) => {
    if (p.end <= p.start) throw new ApiError(400, `${p.name} must end after it starts.`);
    const next = periods[i + 1];
    if (next && next.start < p.end) throw new ApiError(400, `${p.name} and ${next.name} overlap.`);
  });
  if (periods.every((p) => p.isBreak)) throw new ApiError(400, "Keep at least one period for lessons.");
  const rooms = data.rooms.map((r) => ({ name: r.name, _id: idFor(before.rooms, r.id) }));
  if (new Set(rooms.map((r) => r.name.toLowerCase())).size !== rooms.length) throw new ApiError(400, "Two rooms have the same name.");
  if (new Set([...periods, ...rooms].map((x) => String(x._id))).size !== periods.length + rooms.length) throw new ApiError(400, "Something is listed twice. Reload the page.");

  // Lessons would be lost if their period or room went.
  for (const old of before.periods) {
    if (periods.some((p) => String(p._id) === old.id && !p.isBreak)) continue;
    const used = await Lesson.countDocuments({ period: old.id });
    if (used > 0) throw new ApiError(400, `${old.name} has ${used} ${used === 1 ? "lesson" : "lessons"} on the timetables. Clear them before removing it or making it a break.`);
  }
  for (const old of before.rooms) {
    if (rooms.some((r) => String(r._id) === old.id)) continue;
    const used = await Lesson.countDocuments({ room: old.id });
    if (used > 0) throw new ApiError(400, `${old.name} is used by ${used} ${used === 1 ? "lesson" : "lessons"} on the timetables, so it can't be removed.`);
  }
  await TimetableSettings.updateOne({ key: "main" }, { periods, rooms });
  res.json({ message: "Periods and rooms saved.", ...(await loadTimetableSettings()) });
});

// ---------- My own timetable ----------

// Staff: the lessons they give. A trainee: her cohort's. A guardian: that of each of their trainees.
async function ownSheets(user: UserDoc): Promise<TimetableSheet[]> {
  if (user.role === "admin" || user.role === "staff") {
    const mine = await UnitTrainer.find({ trainer: user._id }).lean();
    const lessons = mine.length === 0 ? [] : await loadRunningLessons({ $or: mine.map((m) => ({ cohort: m.cohort, unit: m.unit })) });
    return [{ title: `${user.firstName} ${user.lastName}`, ownLessons: true, lessons }];
  }
  const isTrainee = user.role === "trainee";
  const trainees = (await Trainee.find({ ...(isTrainee ? { user: user._id } : { guardians: user._id }), status: "active", cohort: { $ne: null } } as Record<string, unknown>)
    .sort({ firstName: 1 })
    .lean()) as { firstName: string; lastName: string; cohort?: unknown }[];
  return Promise.all(
    trainees.map(async (t) => {
      const { name } = await findCohort(t.cohort);
      const lessons = await loadLessons({ cohort: t.cohort });
      // Accounts of the staff are not a trainee's business; their names are.
      return { title: isTrainee ? name : `${t.firstName} ${t.lastName}, ${name}`, ownLessons: false, lessons: lessons.map((l) => ({ ...l, trainerId: undefined })) };
    }),
  );
}

router.get("/mine", async (req, res) => {
  const [{ periods }, timetables] = await Promise.all([loadTimetableSettings(), ownSheets(req.user!)]);
  res.json({ periods, timetables });
});

router.get("/mine.pdf", async (req, res) => {
  const [{ periods }, sheets] = await Promise.all([loadTimetableSettings(), ownSheets(req.user!)]);
  if (sheets.length === 0) throw new ApiError(404, "There is no timetable for you yet.");
  sendPdf(res, await timetablePdf(sheets, periods), "Timetable");
});

// ---------- Cohorts' timetables ----------

// GET /api/timetable/clashes — in the whole college.
router.get("/clashes", adminOnly, async (_req, res) => {
  const [lessons, { periods }] = await Promise.all([loadRunningLessons(), loadTimetableSettings()]);
  res.json({ clashes: findClashes(lessons, periods) });
});

router.get("/cohorts/:id", staffOnly, async (req, res) => {
  const { cohort, programme, name } = await findCohort(req.params.id);
  const [settings, units, running] = await Promise.all([loadTimetableSettings(), unitsOf(programme._id), loadRunningLessons()]);
  // A finished cohort's old timetable can still be read, but it no longer clashes with anything.
  const lessons = cohort.isActive ? running.filter((l) => l.cohortId === cohort.id) : await loadLessons({ cohort: cohort._id });
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    isActive: cohort.isActive,
    modules: programme.modules,
    currentModule: cohort.currentModule,
    ...settings,
    units: units.map(unitView),
    lessons,
    clashes: findClashes(running, settings.periods).filter((c) => c.cohortIds.includes(cohort.id)),
  });
});

router.get("/cohorts/:id/timetable.pdf", staffOnly, async (req, res) => {
  const { cohort, name } = await findCohort(req.params.id);
  const [{ periods }, lessons] = await Promise.all([loadTimetableSettings(), loadLessons({ cohort: cohort._id })]);
  sendPdf(res, await timetablePdf([{ title: name, ownLessons: false, lessons }], periods), `Timetable ${name}`);
});

// PUT /api/timetable/cohorts/:id/lessons — sets or clears one lesson. Clashes don't stop it.
router.put("/cohorts/:id/lessons", adminOnly, async (req, res) => {
  const { day, periodId, unitId, roomId } = lessonSchema.parse(req.body);
  const { cohort, name } = await findCohort(req.params.id);
  res.locals.auditLabel = name;
  if (!cohort.isActive) throw new ApiError(400, "This cohort has finished, so its timetable can't be changed.");
  const { periods, rooms } = await loadTimetableSettings();
  const period = periods.find((p) => p.id === periodId);
  if (!period) throw new ApiError(400, "That period no longer exists. Reload the page.");
  if (period.isBreak) throw new ApiError(400, `${period.name} is a break, so it has no lessons.`);
  const when = `${DAY_NAMES[day]}, ${period.name}`;
  const slot = { cohort: cohort._id, day, period: period.id };

  if (!unitId) {
    await Lesson.deleteOne(slot);
    res.json({ message: `${when} cleared.` });
    return;
  }
  const unit = await Unit.findOne({ _id: unitId, programme: cohort.programme } as Record<string, unknown>).catch(() => null);
  if (!unit) throw new ApiError(400, "That unit is not in this cohort's programme.");
  if (roomId && !rooms.some((r) => r.id === roomId)) throw new ApiError(400, "That room no longer exists. Reload the page.");
  await Lesson.updateOne(slot, roomId ? { unit: unit._id, room: roomId } : { unit: unit._id, $unset: { room: 1 } }, { upsert: true });
  res.json({ message: `${when}: ${unit.name}.` });
});

// DELETE /api/timetable/cohorts/:id/lessons — empties the timetable, e.g. for a new module.
router.delete("/cohorts/:id/lessons", adminOnly, async (req, res) => {
  const { cohort, name } = await findCohort(req.params.id);
  res.locals.auditLabel = name;
  await Lesson.deleteMany({ cohort: cohort._id });
  res.json({ message: `The timetable of ${name} is empty now.` });
});

export default router;
