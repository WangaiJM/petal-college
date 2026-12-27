// What became of those who completed. Admins and the liaison officer ask and record; the principal
// can look.
import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { personName } from "../assessment/markSheet.js";
import { managesAttachments, requireManager, seesAll } from "../attachments/access.js";
import { namesOf } from "../attachments/attachmentViews.js";
import { Trainee, traineeLabel, traineePopulate, traineeView, type TraineeRecord } from "../trainees/trainee.model.js";
import { FollowUp, SITUATIONS, findFollowUps, type FollowUpRecord } from "./followUp.model.js";
import { isDue, latestKnown } from "./situation.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "staff"), (req: Request, _res: Response, next: NextFunction) => {
  if (!seesAll(req.user!)) throw new ApiError(403, "Only admins, the principal and the industrial liaison officer can see the graduates.");
  next();
});

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`); // "" for none
const followUpSchema = z.object({
  date: z.iso.date("Enter a valid date").refine((d) => d <= today(), "The date can't be in the future"),
  situation: z.enum(SITUATIONS, "Pick what she does now"),
  place: text(120),
  work: text(120),
  related: z.enum(["yes", "no", ""]),
  note: text(500),
});

const entryView = ({ _id, date, situation, place, work, related, note }: FollowUpRecord) => ({ id: String(_id), date, situation, place, work, related, note });

function graduateView(t: TraineeRecord, entries: FollowUpRecord[]) {
  const { id, admissionNo, phone, email, programmeName, cohortName, completedOn } = traineeView(t, "other");
  const known = latestKnown(entries);
  return { id, name: personName(t), admissionNo, phone, email, programmeName, cohortName, completedOn, latest: known && entryView(known), lastTry: entries[0]?.date, due: isDue(completedOn, entries[0]?.date, today()) };
}

const findGraduates = async (filter: Record<string, unknown>) =>
  (await Trainee.find({ ...filter, status: "completed" }).sort({ completedOn: -1, firstName: 1, lastName: 1 }).populate(traineePopulate).lean()) as unknown as TraineeRecord[];

router.get("/", async (req, res) => {
  const graduates = await findGraduates({});
  const entries = await findFollowUps({ trainee: { $in: graduates.map((t) => t._id) } });
  const entriesOf = new Map<string, FollowUpRecord[]>();
  for (const e of entries) entriesOf.set(String(e.trainee), [...(entriesOf.get(String(e.trainee)) ?? []), e]);
  res.json({ canManage: managesAttachments(req.user!), graduates: graduates.map((t) => graduateView(t, entriesOf.get(String(t._id)) ?? [])) });
});

async function findGraduate(id: unknown) {
  const [graduate] = await findGraduates({ _id: id }).catch(() => []);
  if (!graduate) throw new ApiError(404, "Graduate not found. Only trainees marked as completed are here.");
  return graduate;
}

router.get("/:id", async (req, res) => {
  const graduate = await findGraduate(req.params.id);
  const entries = await findFollowUps({ trainee: graduate._id });
  const names = await namesOf(entries.map((e) => e.recordedBy)); // without the super admin's
  res.json({
    today: today(),
    canManage: managesAttachments(req.user!),
    graduate: graduateView(graduate, entries),
    entries: entries.map((e) => ({ ...entryView(e), recordedByName: names.get(String(e.recordedBy)) })),
  });
});

router.post("/:id/follow-ups", requireManager, async (req, res) => {
  const { place, work, related, note, ...data } = followUpSchema.parse(req.body);
  const graduate = await findGraduate(req.params.id);
  if (graduate.completedOn && data.date < graduate.completedOn) throw new ApiError(400, "The date is before she completed.");
  // Only someone who works or studies has a place, and only then can it be related to her course.
  const busy = ["employed", "self-employed", "studying"].includes(data.situation);
  await FollowUp.create({
    ...data,
    trainee: graduate._id,
    ...(busy && { place: place || undefined, work: work || undefined, related: related || undefined }),
    note: note || undefined,
    recordedBy: req.user!._id,
  });
  res.locals.auditLabel = traineeLabel(graduate);
  res.status(201).json({ message: "Saved." });
});

// For an entry made by mistake.
router.delete("/:id/follow-ups/:entryId", requireManager, async (req, res) => {
  const graduate = await findGraduate(req.params.id);
  const removed = await FollowUp.findOneAndDelete({ _id: req.params.entryId, trainee: graduate._id } as Record<string, unknown>).catch(() => null);
  if (!removed) throw new ApiError(404, "That entry was not found.");
  res.locals.auditLabel = traineeLabel(graduate);
  res.json({ message: "Entry deleted." });
});

export default router;
