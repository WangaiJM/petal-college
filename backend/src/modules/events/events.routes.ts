// The college calendar. Admins and staff add events; staff change only their own. Staff see every
// event; trainees and guardians see those for them and the public ones, which are also on the
// website's Home page. CDACC's dates come from the assessment series and are not typed in twice.
//
// A repeating event is one saved event. Each of its dates is sent as an event of its own: the same
// id, that date, and the series' first dates for editing it.
import { Router } from "express";
import { z } from "zod";
import { isPrincipal, isSuperAdmin, requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { AUDIENCES } from "../announcements/announcement.model.js";
import { Series } from "../cdacc/series.model.js";
import type { UserDoc } from "../users/user.model.js";
import { CalendarEvent, EVENT_CATEGORIES, rangeFilter, type EventRecord } from "./event.model.js";
import { REPEATS, addDays, isOccurrence, occurrences, repeatProblem, seriesLastDate } from "./repeat.js";

const router = Router();
const staffOnly = requireRole("admin", "staff");

const date = z.iso.date("Enter a valid date");
const text = (max: number) => z.string().trim().max(max, `At most ${max} characters`);
const time = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/, "Times must look like 14:00"); // "" means none
// The whole form is sent each time. "" means empty.
const eventSchema = z.object({
  title: text(150).min(3, "The title must have at least 3 characters"),
  description: text(3000),
  category: z.enum(EVENT_CATEGORIES),
  startDate: date,
  endDate: date.or(z.literal("")),
  startTime: time,
  endTime: time,
  location: text(150),
  audience: z.array(z.enum(AUDIENCES)).min(1, "Choose who should see it"),
  repeat: z.enum(REPEATS),
  repeatUntil: date.or(z.literal("")),
});
const rangeSchema = z.object({ from: date, to: date });

type Author = { _id: unknown; firstName: string; lastName: string; isSuperAdmin?: boolean } | null;

// What the viewer gets. Who may see it and who added it are only for staff, and other admins
// must not learn of the super admin.
function eventView(e: EventRecord, viewer: UserDoc | undefined, on = { startDate: e.startDate, endDate: e.endDate }) {
  const author = e.author as Author;
  const forStaff = viewer?.role === "admin" || viewer?.role === "staff";
  const showAuthor = forStaff && author && (!author.isSuperAdmin || isSuperAdmin(viewer));
  return {
    id: String(e._id),
    title: e.title,
    description: e.description || undefined,
    category: e.category,
    ...on,
    startTime: e.startTime || undefined,
    endTime: e.endTime || undefined,
    location: e.location || undefined,
    audience: forStaff ? e.audience : undefined,
    authorName: showAuthor ? `${author.firstName} ${author.lastName}` : undefined,
    canEdit: forStaff && (viewer.role === "admin" || String(author?._id) === viewer.id),
    ...(e.repeat && e.repeat !== "none" ? { repeat: e.repeat, repeatUntil: e.repeatUntil || undefined, seriesStartDate: e.startDate, seriesEndDate: e.endDate } : {}),
  };
}

async function loadDates(filter: Record<string, unknown>, from: string, to: string, viewer?: UserDoc) {
  const events = (await CalendarEvent.find({ ...filter, ...rangeFilter(from, to) })
    .populate("author", "firstName lastName isSuperAdmin")
    .lean()) as unknown as EventRecord[];
  return events.flatMap((e) => occurrences(e, from, to).map((on) => eventView(e, viewer, on)));
}

const inOrder = (a: { startDate: string; startTime?: string }, b: { startDate: string; startTime?: string }) =>
  a.startDate.localeCompare(b.startDate) || (a.startTime ?? "").localeCompare(b.startTime ?? "");

// CDACC's dates. The registration deadline is the office's business; the assessment is everyone's.
async function cdaccDates(from: string, to: string, forStaff: boolean) {
  const series = await Series.find().lean();
  return series
    .flatMap((s) => [
      ...(forStaff ? [{ id: `${s._id}-closes`, title: `CDACC registration closes: ${s.name}`, startDate: s.closes, endDate: s.closes }] : []),
      ...(s.starts ? [{ id: `${s._id}-assessment`, title: `CDACC assessment: ${s.name}`, startDate: s.starts, endDate: s.ends || s.starts }] : []),
    ])
    .filter((e) => e.startDate <= to && e.endDate >= from)
    .map((e) => ({ ...e, category: "assessment" as const, startTime: undefined, fromCdacc: true, canEdit: false }));
}

// ---------- Reading ----------

// GET /api/events/public — the next few public events, for the Home page. No login.
router.get("/public", async (_req, res) => {
  const from = today();
  const events = await loadDates({ audience: "public" }, from, addDays(from, 366));
  res.json({ events: events.sort(inOrder).slice(0, 4) });
});

// GET /api/events?from=2027-01-01&to=2027-01-31
router.get("/", requireAuth, async (req, res) => {
  const { from, to } = rangeSchema.parse(req.query);
  if (from > to || addDays(from, 400) < to) throw new ApiError(400, "Ask for at most a year of the calendar.");
  const user = req.user!;
  const forStaff = user.role === "admin" || user.role === "staff";
  const [events, cdacc] = await Promise.all([
    loadDates(forStaff ? {} : { audience: { $in: [user.role, "public"] } }, from, to, user),
    cdaccDates(from, to, forStaff),
  ]);
  res.json({ events: [...events, ...cdacc].sort(inOrder) });
});

// ---------- Changing ----------

// As for announcements: only the principal and admins speak to guardians and the public.
function checkAudience(user: UserDoc, audience: string[]) {
  if (!isPrincipal(user) && audience.some((a) => a === "guardian" || a === "public")) {
    throw new ApiError(403, "Only the principal or an admin can add events for guardians or the website.");
  }
}

// What is saved, from what the form sent. oneDate: a date taken out of a series, which never repeats.
function fieldsFrom(data: z.infer<typeof eventSchema>, oneDate = false) {
  const { startDate, startTime, endTime } = data;
  const endDate = data.endDate || startDate;
  if (endDate < startDate) throw new ApiError(400, "The last day can't be before the first.");
  if (endTime && !startTime) throw new ApiError(400, "Enter a start time, or leave both times empty.");
  if (endTime && endDate === startDate && endTime <= startTime) throw new ApiError(400, "The end time must be after the start time.");
  const repeat = oneDate ? ("none" as const) : data.repeat;
  const series = { startDate, endDate, repeat, repeatUntil: repeat === "none" ? undefined : data.repeatUntil || undefined };
  const problem = repeatProblem(series);
  if (problem) throw new ApiError(400, problem);
  return {
    ...series,
    title: data.title,
    description: data.description || undefined,
    category: data.category,
    startTime: startTime || undefined,
    endTime: endTime || undefined,
    location: data.location || undefined,
    audience: data.audience,
    lastDate: seriesLastDate(series),
  };
}

async function findEditable(user: UserDoc, id: unknown) {
  const event = await CalendarEvent.findById(id).catch(() => null);
  if (!event) throw new ApiError(404, "Event not found.");
  if (user.role !== "admin" && String(event.author) !== user.id) throw new ApiError(403, "You can only change events you added.");
  return event;
}

router.post("/", requireAuth, staffOnly, async (req, res) => {
  const data = eventSchema.parse(req.body);
  checkAudience(req.user!, data.audience);
  await CalendarEvent.create({ ...fieldsFrom(data), author: req.user!._id });
  res.locals.auditLabel = data.title;
  res.status(201).json({ message: "Event added." });
});

// Changes the event, or the whole series of a repeating one.
router.patch("/:id", requireAuth, staffOnly, async (req, res) => {
  const event = await findEditable(req.user!, req.params.id);
  const data = eventSchema.parse(req.body);
  checkAudience(req.user!, data.audience);
  for (const [key, value] of Object.entries(fieldsFrom(data))) event.set(key, value); // one at a time, so empty ones are cleared
  // Dates taken out earlier stay out only while the series still has them.
  const skipDates = (event.skipDates ?? []).filter((d) => isOccurrence({ ...event.toObject(), skipDates: [] }, d));
  event.set("skipDates", skipDates.length > 0 ? skipDates : undefined);
  await event.save();
  res.locals.auditLabel = event.title;
  res.json({ message: "Event saved." });
});

router.delete("/:id", requireAuth, staffOnly, async (req, res) => {
  const event = await findEditable(req.user!, req.params.id);
  await event.deleteOne();
  res.locals.auditLabel = event.title;
  res.json({ message: "Event deleted." });
});

// One date of a repeating event, e.g. /:id/dates/2027-02-04.
async function findDate(user: UserDoc, id: unknown, day: unknown) {
  const event = await findEditable(user, id);
  const on = date.parse(day);
  if (event.repeat === "none") throw new ApiError(400, "This event doesn't repeat.");
  if (!isOccurrence(event.toObject(), on)) throw new ApiError(404, "The event isn't on that date.");
  return { event, on };
}

async function skipDate(event: InstanceType<typeof CalendarEvent>, on: string) {
  event.set("skipDates", [...(event.skipDates ?? []), on].sort());
  await event.save();
}

router.delete("/:id/dates/:date", requireAuth, staffOnly, async (req, res) => {
  const { event, on } = await findDate(req.user!, req.params.id, req.params.date);
  await skipDate(event, on);
  res.locals.auditLabel = `${event.title}, ${on}`;
  res.json({ message: "That date was removed. The others stay." });
});

// Changes one date: it leaves the series and becomes an event of its own.
router.put("/:id/dates/:date", requireAuth, staffOnly, async (req, res) => {
  const { event, on } = await findDate(req.user!, req.params.id, req.params.date);
  const data = eventSchema.parse(req.body);
  checkAudience(req.user!, data.audience);
  await CalendarEvent.create({ ...fieldsFrom(data, true), author: event.author });
  await skipDate(event, on);
  res.locals.auditLabel = `${event.title}, ${on}`;
  res.json({ message: "Saved for that date only." });
});

export default router;
