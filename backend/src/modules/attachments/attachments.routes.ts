// Industrial attachment: host organisations, who is placed where, the logbook, visits, and the
// result. See access.ts for who may do what, and placement.ts for the rules.
import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { sendPdf } from "../../services/pdf.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { seesResults } from "../assessment/access.js";
import { personName } from "../assessment/markSheet.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { findCohort } from "../portfolio/access.js";
import { Trainee, traineeLabel } from "../trainees/trainee.model.js";
import { User } from "../users/user.model.js";
import { managesAttachments, openAttachment, requireManager, seesAll } from "./access.js";
import { Attachment, LogEntry, VISIT_KINDS, findLog } from "./attachment.model.js";
import { letterPdf, logbookPdf } from "./attachmentPdf.js";
import { AttachmentSettings, MARKED_BY, loadAttachmentSettings } from "./attachmentSettings.model.js";
import { attachmentRows, findAttachments, fullView, namesOf } from "./attachmentViews.js";
import { Host, hostView } from "./host.model.js";
import { lastDay, overlaps, resultOf, weeksOf } from "./placement.js";

const router = Router();
router.use(requireAuth);
const staffOnly = requireRole("admin", "staff");
const adminOnly = requireRole("admin");

const date = z.iso.date("Enter a valid date");
const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`); // "" for none
const phone = z.union([z.literal(""), z.string().trim().regex(/^\+?[\d\s().-]{7,20}$/, "Enter a valid phone number")]);

const settingsSchema = z.object({
  weeks: z.number("Enter the number of weeks").int("Enter whole weeks").min(1, "Enter at least 1 week").max(104),
  visits: z.number("Enter the number of visits").int("Enter a whole number of visits").min(0).max(20),
  passMark: z.number("Enter the pass mark").min(1, "The pass mark must be at least 1%").max(100, "The pass mark can be at most 100%"),
  criteria: z
    .array(
      z.object({
        id: z.string().optional(), // left out for a new one
        name: z.string().trim().min(1, "Give every criterion a name").max(120),
        by: z.enum(MARKED_BY),
        outOf: z.number("Enter what each criterion is out of").min(1, "A criterion must be out of at least 1").max(1000),
      }),
    )
    .min(1, "Add at least one criterion")
    .max(30, "There can be at most 30 criteria"),
});

const hostSchema = z.object({
  name: z.string().trim().min(1, "Enter the organisation's name").max(120),
  town: z.string().trim().min(1, "Enter the town or place").max(80),
  contactName: text(80),
  phone,
  email: z.union([z.literal(""), z.email("Enter a valid email address")]),
  note: text(500),
});

const detailsSchema = z.object({
  hostId: z.string().min(1, "Pick a host organisation"),
  startDate: date,
  endDate: date,
  work: text(200),
  supervisorName: text(80),
  supervisorPhone: phone,
  assessorId: z.string(), // "" means nobody yet
});
const newSchema = detailsSchema.extend({ traineeId: z.string().min(1, "Pick a trainee") });
const stopSchema = z.object({ stoppedOn: date, reason: z.string().trim().min(1, "Say why it ended early").max(300) });

const weekSchema = z.object({
  days: z.number("Enter the days worked").int("Enter whole days").min(0).max(7, "A week has at most 7 days"),
  work: z.string().trim().min(1, "Write what was done").max(1500, "Use at most 1500 characters"),
  learned: text(1500),
});
const checkSchema = z
  .object({ accept: z.boolean(), comment: text(500), updatedAt: z.string() })
  .refine((d) => d.accept || d.comment, { message: "Say what she should put right", path: ["comment"] });
const visitSchema = z.object({ date, kind: z.enum(VISIT_KINDS), report: text(2000) });
const marksSchema = z.object({ marks: z.array(z.object({ criterionId: z.string(), mark: z.number().min(0, "A mark can't be below 0").nullable() })).max(30), comment: text(1000) });

// ---------- Settings ----------

router.get("/settings", staffOnly, async (_req, res) => {
  res.json(await loadAttachmentSettings());
});

router.put("/settings", adminOnly, async (req, res) => {
  const { criteria, ...data } = settingsSchema.parse(req.body);
  if (new Set(criteria.map((c) => c.name.toLowerCase())).size !== criteria.length) throw new ApiError(400, "Two criteria have the same name.");
  const known = new Set((await loadAttachmentSettings()).settings.criteria.map((c) => c.id));
  const sent = criteria.flatMap((c) => c.id ?? []);
  if (sent.some((id) => !known.has(id)) || new Set(sent).size !== sent.length) throw new ApiError(409, "The criteria were changed by someone else. Reload the page.");
  await AttachmentSettings.updateOne({}, { $set: { ...data, criteria: criteria.map((c) => ({ ...c, id: c.id ?? String(new Types.ObjectId()) })) } }, { upsert: true });
  res.json({ message: "Attachment settings saved." });
});

// ---------- Host organisations ----------

router.get("/hosts", staffOnly, requireManager, async (_req, res) => {
  const [hosts, counts] = await Promise.all([
    Host.find().sort({ name: 1, town: 1 }).lean(),
    Attachment.aggregate<{ _id: unknown; count: number }>([{ $group: { _id: "$host", count: { $sum: 1 } } }]),
  ]);
  const countOf = new Map(counts.map((c) => [String(c._id), c.count]));
  res.json({ hosts: hosts.map((h) => ({ ...hostView(h), note: h.note, attachmentCount: countOf.get(String(h._id)) ?? 0 })) });
});

async function checkHostName(name: string, town: string, exceptId?: string) {
  const same = await Host.findOne({ name, town }).collation({ locale: "en", strength: 2 });
  if (same && same.id !== exceptId) throw new ApiError(409, `${same.name}, ${same.town} is on the list already.`);
}

async function findHost(id: unknown) {
  const host = await Host.findById(id).catch(() => null);
  if (!host) throw new ApiError(404, "Host organisation not found.");
  return host;
}

router.post("/hosts", staffOnly, requireManager, async (req, res) => {
  const data = hostSchema.parse(req.body);
  await checkHostName(data.name, data.town);
  const host = await Host.create(data);
  res.locals.auditLabel = host.name;
  res.status(201).json({ message: `${host.name} added.`, id: host.id });
});

router.patch("/hosts/:id", staffOnly, requireManager, async (req, res) => {
  const data = hostSchema.parse(req.body);
  const host = await findHost(req.params.id);
  await checkHostName(data.name, data.town, host.id);
  await host.set(data).save();
  res.locals.auditLabel = host.name;
  res.json({ message: `${host.name} saved.` });
});

router.delete("/hosts/:id", staffOnly, requireManager, async (req, res) => {
  const host = await findHost(req.params.id);
  if (await Attachment.exists({ host: host._id })) throw new ApiError(400, `Trainees have been attached to ${host.name}, so it can't be deleted.`);
  await host.deleteOne();
  res.locals.auditLabel = host.name;
  res.json({ message: `${host.name} deleted.` });
});

// ---------- Lists ----------

// Staff who can be picked. Never the super admin, whose account other admins must not see.
const ASSESSOR_FILTER = { role: { $in: ["staff", "admin"] }, isActive: true, isSuperAdmin: { $ne: true } };

router.get("/assessors", staffOnly, requireManager, async (_req, res) => {
  const users = await User.find(ASSESSOR_FILTER as Record<string, unknown>).sort({ firstName: 1, lastName: 1 });
  res.json({ assessors: users.map((u) => ({ id: u.id as string, name: `${u.firstName} ${u.lastName}`, position: u.position })) });
});

// GET /api/attachments — all of them for those who see everything; otherwise those this person
// assesses, and those of cohorts they coordinate.
router.get("/", staffOnly, async (req, res) => {
  const user = req.user!;
  const cohorts = seesAll(user) ? [] : await Cohort.find({ coordinator: user._id }).distinct("_id");
  const filter = seesAll(user) ? {} : { $or: [{ assessor: user._id }, { cohort: { $in: cohorts } }] };
  const [attachments, { settings, confirmed }] = await Promise.all([attachmentRows(filter, today()), loadAttachmentSettings()]);
  res.json({ attachments, visitsNeeded: settings.visits, confirmed, canManage: managesAttachments(user) });
});

// GET /api/attachments/cohorts/:id — every trainee of a cohort, placed or not.
router.get("/cohorts/:id", staffOnly, async (req, res) => {
  const user = req.user!;
  const { cohort, name } = await findCohort(req.params.id);
  if (!seesAll(user) && !seesResults(user, cohort)) throw new ApiError(403, "Only admins, the liaison officer, the principal and this cohort's coordinator can see its attachments.");
  const trainees = await Trainee.find({ cohort: cohort._id, status: { $ne: "withdrawn" } }).sort({ firstName: 1, lastName: 1 }).lean();
  // Also what she did in an earlier cohort.
  const rows = await attachmentRows({ trainee: { $in: trainees.map((t) => t._id) } }, today());
  const { settings } = await loadAttachmentSettings();
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    canManage: managesAttachments(user),
    weeks: settings.weeks,
    visitsNeeded: settings.visits,
    trainees: trainees.map((t) => ({ id: String(t._id), name: personName(t), admissionNo: t.admissionNo, status: t.status, attachments: rows.filter((r) => r.traineeId === String(t._id)) })),
  });
});

router.get("/mine", requireRole("trainee", "guardian"), async (req, res) => {
  const viewer = req.user!.role === "trainee" ? "trainee" : "guardian";
  const trainees = await Trainee.find((viewer === "trainee" ? { user: req.user!._id } : { guardians: req.user!._id }) as Record<string, unknown>).sort({ firstName: 1 });
  const records = await findAttachments({ trainee: { $in: trainees.map((t) => t._id) } });
  const log = await findLog({ attachment: { $in: records.map((a) => a._id) } });
  const views = await Promise.all(records.map((a) => fullView(a, log.filter((e) => String(e.attachment) === String(a._id)), viewer, today())));
  res.json({ trainees: trainees.map((t) => ({ id: t.id as string, name: personName(t), admissionNo: t.admissionNo, attachments: views.filter((v) => v.traineeId === t.id) })) });
});

// For her record page. An assessor sees only the attachments they assess.
router.get("/trainees/:id", staffOnly, async (req, res) => {
  const user = req.user!;
  const trainee = await Trainee.findById(req.params.id).catch(() => null);
  if (!trainee) throw new ApiError(404, "Trainee not found.");
  const all = seesAll(user) || seesResults(user, await Cohort.findById(trainee.cohort));
  const attachments = await attachmentRows({ trainee: trainee._id, ...(all ? {} : { assessor: user._id }) }, today());
  if (!all && attachments.length === 0) throw new ApiError(403, "You don't assess this trainee's attachment.");
  res.json({ attachments });
});

// ---------- Placing a trainee ----------

type Details = z.infer<typeof detailsSchema>;

// Checks a placement before it is saved, and gives the fields to save.
async function checkDetails(traineeId: unknown, data: Details, before?: { id: string; assessor?: unknown }) {
  if (data.endDate < data.startDate) throw new ApiError(400, "The last day must be after the first.");
  if (weeksOf(data.startDate, data.endDate).length > 105) throw new ApiError(400, "An attachment can last at most two years. Check the dates.");
  const host = await findHost(data.hostId);
  const others = (await Attachment.find({ trainee: traineeId } as Record<string, unknown>)).filter((a) => String(a._id) !== before?.id && overlaps(a, data));
  if (others.length > 0) throw new ApiError(400, `She already has an attachment from ${others[0].startDate} to ${lastDay(others[0])}. The dates can't overlap.`);
  // An assessor who was already there stays, even if their account has since been switched off.
  if (data.assessorId && data.assessorId !== String(before?.assessor)) {
    const found = await User.exists({ _id: data.assessorId, ...ASSESSOR_FILTER } as Record<string, unknown>).catch(() => null);
    if (!found) throw new ApiError(400, "Pick an active staff member as the assessor.");
  }
  const { hostId: _hostId, assessorId, ...fields } = data;
  return { host, fields: { ...fields, host: host._id }, assessorId };
}

router.post("/", staffOnly, requireManager, async (req, res) => {
  const { traineeId, ...data } = newSchema.parse(req.body);
  const trainee = await Trainee.findById(traineeId).catch(() => null);
  if (!trainee) throw new ApiError(404, "Trainee not found.");
  if (trainee.status !== "active") throw new ApiError(400, "Only an active trainee can be placed.");
  if (!trainee.cohort) throw new ApiError(400, "Put her in a cohort first.");
  const { host, fields, assessorId } = await checkDetails(trainee._id, data);
  const attachment = await Attachment.create({ ...fields, trainee: trainee._id, cohort: trainee.cohort, assessor: assessorId || undefined } as Record<string, unknown>);
  res.locals.auditLabel = `${traineeLabel(trainee)}: ${host.name}`;
  res.status(201).json({ message: `${personName(trainee)} is placed at ${host.name}.`, id: String(attachment._id) });
});

const LOCKED = "Her result has been released. Take it back first to change anything.";

router.get("/:id", staffOnly, async (req, res) => {
  const { attachment, assesses, manages } = await openAttachment(req.params.id, req.user!);
  const [[record], log, { settings, confirmed }] = await Promise.all([findAttachments({ _id: attachment._id }), findLog({ attachment: attachment._id }), loadAttachmentSettings()]);
  res.json({
    attachment: await fullView(record, log, "staff", today()),
    today: today(),
    visitsNeeded: settings.visits,
    passMark: settings.passMark,
    confirmed,
    // Marks for a criterion that has since been removed are left out.
    criteria: settings.criteria.map((c) => ({ ...c, mark: attachment.marks.find((m) => m.criterion === c.id)?.mark })),
    comment: attachment.comment ?? "",
    canManage: manages,
    canAssess: assesses && !attachment.result,
    canRelease: req.user!.role === "admin",
  });
});

router.patch("/:id", staffOnly, requireManager, async (req, res) => {
  const data = detailsSchema.parse(req.body);
  const { attachment, trainee } = await openAttachment(req.params.id, req.user!);
  if (attachment.result) throw new ApiError(400, LOCKED);
  if (attachment.stoppedOn && (attachment.stoppedOn < data.startDate || attachment.stoppedOn > data.endDate)) {
    throw new ApiError(400, `It ended early on ${attachment.stoppedOn}, which must stay between the first and last day.`);
  }
  const { host, fields, assessorId } = await checkDetails(trainee._id, data, { id: String(attachment._id), assessor: attachment.assessor });
  const weeks = weeksOf(data.startDate, data.endDate);
  if ((await findLog({ attachment: attachment._id })).some((e) => !weeks.includes(e.week))) throw new ApiError(400, "Her logbook has weeks outside these dates.");
  attachment.set(fields as Record<string, unknown>);
  attachment.set("assessor", assessorId || undefined);
  await attachment.save();
  res.locals.auditLabel = `${traineeLabel(trainee)}: ${host.name}`;
  res.json({ message: "Attachment saved." });
});

// Only for one made by mistake. One that began and failed is ended early instead.
router.delete("/:id", staffOnly, requireManager, async (req, res) => {
  const { attachment, trainee } = await openAttachment(req.params.id, req.user!);
  if (attachment.result || attachment.marks.length > 0 || attachment.visits.length > 0 || (await LogEntry.exists({ attachment: attachment._id }))) {
    throw new ApiError(400, "This attachment has a logbook, visits or marks, so it can't be deleted. End it early instead.");
  }
  await attachment.deleteOne();
  res.locals.auditLabel = traineeLabel(trainee);
  res.json({ message: "Attachment deleted." });
});

router.post("/:id/stop", staffOnly, requireManager, async (req, res) => {
  const { stoppedOn, reason } = stopSchema.parse(req.body);
  const { attachment, trainee } = await openAttachment(req.params.id, req.user!);
  if (attachment.result) throw new ApiError(400, LOCKED);
  if (stoppedOn > today()) throw new ApiError(400, "Her last day there can't be in the future. Change the dates instead.");
  if (stoppedOn < attachment.startDate || stoppedOn > attachment.endDate) throw new ApiError(400, "Her last day there must be between the first and last day of the attachment.");
  attachment.set({ stoppedOn, stopReason: reason });
  await attachment.save();
  res.locals.auditLabel = traineeLabel(trainee);
  res.json({ message: "The attachment has ended early. She can be placed somewhere else." });
});

router.delete("/:id/stop", staffOnly, requireManager, async (req, res) => {
  const { attachment, trainee } = await openAttachment(req.params.id, req.user!);
  if (!attachment.stoppedOn) throw new ApiError(400, "This attachment did not end early.");
  const planned = { startDate: attachment.startDate, endDate: attachment.endDate };
  const others = await Attachment.find({ trainee: trainee._id, _id: { $ne: attachment._id } } as Record<string, unknown>);
  if (others.some((a) => overlaps(a, planned))) throw new ApiError(400, "She has been placed somewhere else in that time.");
  attachment.set("stoppedOn", undefined);
  attachment.set("stopReason", undefined);
  await attachment.save();
  res.locals.auditLabel = traineeLabel(trainee);
  res.json({ message: "The attachment goes on." });
});

// ---------- Papers ----------

const staffOrTrainee = requireRole("admin", "staff", "trainee");

router.get("/:id/letter.pdf", staffOrTrainee, async (req, res) => {
  const { attachment, trainee } = await openAttachment(req.params.id, req.user!);
  const [record] = await findAttachments({ _id: attachment._id });
  const names = await namesOf([attachment.assessor]);
  sendPdf(res, await letterPdf(record, names.get(String(attachment.assessor))), `attachment-letter-${trainee.admissionNo}`);
});

router.get("/:id/logbook.pdf", staffOrTrainee, async (req, res) => {
  const { attachment, trainee } = await openAttachment(req.params.id, req.user!);
  const [record] = await findAttachments({ _id: attachment._id });
  sendPdf(res, await logbookPdf(record, await findLog({ attachment: attachment._id })), `logbook-${trainee.admissionNo}`);
});

// ---------- Logbook ----------

// PUT /api/attachments/:id/weeks/2027-02-01 — she writes a week, or corrects it until it is checked.
// Staff can type in a paper logbook; what they write needs no second check.
router.put("/:id/weeks/:week", staffOrTrainee, async (req, res) => {
  const data = weekSchema.parse(req.body);
  const { attachment, trainee, isHers, assesses } = await openAttachment(req.params.id, req.user!);
  if (!isHers && !assesses) throw new ApiError(403, "Only she, her assessor, the liaison officer and admins can write in her logbook.");
  if (attachment.result) throw new ApiError(400, "The result has been released, so the logbook can't be changed.");
  const week = date.parse(req.params.week);
  if (!weeksOf(attachment.startDate, lastDay(attachment)).includes(week)) throw new ApiError(400, "That week is not part of the attachment.");
  if (week > today()) throw new ApiError(400, "That week has not started yet.");

  const key = { attachment: attachment._id, week };
  const change = {
    $set: { ...data, status: isHers ? "waiting" : "checked", ...(isHers ? {} : { checkedBy: req.user!._id }) },
    $unset: { comment: 1, ...(isHers ? { checkedBy: 1 } : {}) },
  };
  if (await LogEntry.exists(key)) {
    // In one step, so she can't change a week while it is being checked.
    const done = await LogEntry.updateOne({ ...key, ...(isHers ? { status: { $ne: "checked" } } : {}) } as Record<string, unknown>, change);
    if (done.matchedCount === 0) throw new ApiError(400, "This week has been checked, so it can't be changed. Ask your assessor.");
  } else {
    await LogEntry.create({ ...key, ...change.$set } as Record<string, unknown>);
  }
  res.locals.auditLabel = `${traineeLabel(trainee)}, week of ${week}`;
  res.json({ message: "Week saved." });
});

router.post("/:id/weeks/:week/check", staffOnly, async (req, res) => {
  const { accept, comment, updatedAt } = checkSchema.parse(req.body);
  const { attachment, trainee, assesses } = await openAttachment(req.params.id, req.user!);
  if (!assesses) throw new ApiError(403, "Only her assessor, the liaison officer and admins can check her logbook.");
  if (attachment.result) throw new ApiError(400, LOCKED);
  const [entry] = await findLog({ attachment: attachment._id, week: req.params.week });
  if (!entry) throw new ApiError(404, "Nothing has been written for that week.");
  const done = await LogEntry.updateOne(
    { _id: entry._id, updatedAt: new Date(updatedAt) } as Record<string, unknown>,
    { $set: { status: accept ? "checked" : "returned", checkedBy: req.user!._id, ...(comment ? { comment } : {}) }, ...(comment ? {} : { $unset: { comment: 1 } }) },
  );
  if (done.matchedCount === 0) throw new ApiError(409, "This week was changed a moment ago. Reload the page and read it again.");
  res.locals.auditLabel = `${traineeLabel(trainee)}, week of ${entry.week}: ${accept ? "checked" : "returned"}`;
  res.json({ message: accept ? "Week checked." : "Returned to the trainee." });
});

// ---------- Visits ----------

async function openToAssess(id: unknown, user: Express.Request["user"] & object) {
  const found = await openAttachment(id, user);
  if (!found.assesses) throw new ApiError(403, "Only her assessor, the liaison officer and admins can do this.");
  if (found.attachment.result) throw new ApiError(400, LOCKED);
  return found;
}

function checkVisit(visit: z.infer<typeof visitSchema>, a: { startDate: string; endDate: string; stoppedOn?: string | null }) {
  if (visit.date < a.startDate || visit.date > lastDay(a)) throw new ApiError(400, "That day is outside the attachment.");
  if (visit.report && visit.date > today()) throw new ApiError(400, "Write the report after the visit. A visit still to come can be saved without one.");
}

router.post("/:id/visits", staffOnly, async (req, res) => {
  const data = visitSchema.parse(req.body);
  const { attachment, trainee } = await openToAssess(req.params.id, req.user!);
  checkVisit(data, attachment);
  if (attachment.visits.length >= 50) throw new ApiError(400, "There are too many visits.");
  attachment.visits.push({ ...data, visitor: req.user!._id });
  await attachment.save();
  res.locals.auditLabel = `${traineeLabel(trainee)}, ${data.date}`;
  res.status(201).json({ message: data.report ? "Visit recorded." : "Visit planned. Write its report afterwards." });
});

router.patch("/:id/visits/:visitId", staffOnly, async (req, res) => {
  const data = visitSchema.parse(req.body);
  const { attachment, trainee } = await openToAssess(req.params.id, req.user!);
  const visit = attachment.visits.find((v) => String(v._id) === req.params.visitId);
  if (!visit) throw new ApiError(404, "Visit not found.");
  checkVisit(data, attachment);
  // Whoever writes the report is the one who went.
  visit.set({ ...data, ...(data.report && !visit.report ? { visitor: req.user!._id } : {}) });
  await attachment.save();
  res.locals.auditLabel = `${traineeLabel(trainee)}, ${data.date}`;
  res.json({ message: "Visit saved." });
});

router.delete("/:id/visits/:visitId", staffOnly, async (req, res) => {
  const { attachment, trainee } = await openToAssess(req.params.id, req.user!);
  const visit = attachment.visits.find((v) => String(v._id) === req.params.visitId);
  if (!visit) throw new ApiError(404, "Visit not found.");
  const day = visit.date;
  visit.deleteOne();
  await attachment.save();
  res.locals.auditLabel = `${traineeLabel(trainee)}, ${day}`;
  res.json({ message: "Visit deleted." });
});

// ---------- The result ----------

router.put("/:id/marks", staffOnly, async (req, res) => {
  const { marks, comment } = marksSchema.parse(req.body);
  const { attachment, trainee } = await openToAssess(req.params.id, req.user!);
  if (attachment.stoppedOn) throw new ApiError(400, "This attachment ended early, so it has no result.");
  if (attachment.startDate > today()) throw new ApiError(400, "This attachment has not started yet.");
  const { settings } = await loadAttachmentSettings();
  const given = marks.flatMap(({ criterionId, mark }) => {
    const criterion = settings.criteria.find((c) => c.id === criterionId);
    if (!criterion) throw new ApiError(409, "The criteria have changed. Reload the page.");
    if (mark !== null && mark > criterion.outOf) throw new ApiError(400, `${criterion.name} is out of ${criterion.outOf}.`);
    return mark === null ? [] : { criterion: criterionId, mark };
  });
  if (new Set(given.map((m) => m.criterion)).size !== given.length) throw new ApiError(400, "A criterion was sent twice. Reload the page.");
  attachment.set("marks", given);
  attachment.set("comment", comment || undefined);
  await attachment.save();
  res.locals.auditLabel = traineeLabel(trainee);
  const missing = settings.criteria.length - given.length;
  res.json({ message: missing > 0 ? `Saved. ${missing} of ${settings.criteria.length} marks still to enter.` : "Saved. An admin can now release the result." });
});

router.post("/:id/release", adminOnly, async (req, res) => {
  const { attachment, trainee } = await openToAssess(req.params.id, req.user!);
  const { settings, confirmed } = await loadAttachmentSettings();
  if (!confirmed) throw new ApiError(400, "Check and save the Attachment Settings first: the marks there are only placeholders.");
  if (attachment.stoppedOn) throw new ApiError(400, "This attachment ended early, so it has no result.");
  if (attachment.endDate > today()) throw new ApiError(400, "The attachment is not over yet.");
  const scores = settings.criteria.flatMap(({ id, name, by, outOf }) => {
    const mark = attachment.marks.find((m) => m.criterion === id)?.mark;
    return mark === undefined ? [] : { name, by, outOf, mark };
  });
  if (scores.length < settings.criteria.length) throw new ApiError(400, "Some marks are still missing.");
  const over = scores.find((s) => s.mark > s.outOf);
  if (over) throw new ApiError(400, `${over.name} is now out of ${over.outOf}. Correct its mark first.`);
  const result = { scores, passMark: settings.passMark, ...resultOf(scores, settings.passMark), releasedAt: new Date() };
  // Only if nobody changed the marks since they were read.
  const done = await Attachment.updateOne({ _id: attachment._id, updatedAt: attachment.updatedAt, result: { $exists: false } }, { $set: { result } });
  if (done.matchedCount === 0) throw new ApiError(409, "The marks were changed a moment ago. Reload the page.");
  res.locals.auditLabel = `${traineeLabel(trainee)}: ${result.percent}%`;
  res.json({ message: "Result released. She can see it now." });
});

router.delete("/:id/release", adminOnly, async (req, res) => {
  const { attachment, trainee } = await openAttachment(req.params.id, req.user!);
  if (!attachment.result) throw new ApiError(400, "No result has been released.");
  // The audit log keeps what it was.
  res.locals.auditLabel = `${traineeLabel(trainee)} (was ${attachment.result.percent}%)`;
  attachment.set("result", undefined);
  await attachment.save();
  res.json({ message: "Result taken back. The marks can be corrected." });
});

export default router;
