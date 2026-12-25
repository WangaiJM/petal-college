// Progression and completion: moving a cohort to its next module, marking trainees as completed, the
// log of both with undo, and transcripts.
//
// Admins do all of it. The principal and a cohort's coordinator can look, and print transcripts.
import { Router } from "express";
import { z } from "zod";
import { isSuperAdmin, requireAuth, requireRole } from "../../middleware/auth.js";
import { sendPdf } from "../../services/pdf.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { seesResults } from "../assessment/access.js";
import { buildReports, findForReport } from "../assessment/report.js";
import { Attachment } from "../attachments/attachment.model.js";
import { attachmentRows } from "../attachments/attachmentViews.js";
import { Certificate } from "../cdacc/certificate.model.js";
import { Entry } from "../cdacc/entry.model.js";
import { officialRecords } from "../cdacc/officialRecord.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { findCohort } from "../portfolio/access.js";
import { Programme } from "../programmes/programme.model.js";
import { Trainee, traineePopulate, traineeView, type TraineeRecord } from "../trainees/trainee.model.js";
import { User, type UserDoc } from "../users/user.model.js";
import { ProgressionRun, type RunRecord } from "./progressionRun.model.js";
import { isComplete, loadStanding, type Standing } from "./standing.js";
import { completeTrainees, latestRunId, moveCohort, undoRun } from "./steps.js";
import { transcriptsPdf } from "./transcriptPdf.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "staff"));
const adminOnly = requireRole("admin");

const moveSchema = z.object({ fromModule: z.number().int().min(1), yearOfStudy: z.number().int().min(1).max(6, "The year of study can be at most 6") });
const completeSchema = z.object({
  traineeIds: z.array(z.string()).min(1, "Tick at least one trainee").max(1000),
  completedOn: z.iso.date("Enter a valid date").refine((d) => d <= today(), "The date can't be in the future"),
  finishCohort: z.boolean(),
});

const withoutLogin = ({ userId: _userId, cohortId: _cohortId, ...rest }: Standing) => rest;

async function openCohort(id: unknown, user: UserDoc) {
  const found = await findCohort(id);
  if (!seesResults(user, found.cohort)) throw new ApiError(403, "Only admins, the principal and this cohort's coordinator can see its progress.");
  return found;
}

// GET /api/progression — every running cohort, and where it stands.
router.get("/", adminOnly, async (_req, res) => {
  const [cohorts, programmes] = await Promise.all([Cohort.find({ isActive: true }).lean(), Programme.find().select("name code modules").lean()]);
  const standing = await loadStanding({ cohort: { $in: cohorts.map((c) => c._id) }, status: "active" });
  const byId = new Map(programmes.map((p) => [String(p._id), p]));
  res.json({
    cohorts: cohorts
      .flatMap((c) => {
        const programme = byId.get(String(c.programme));
        if (!programme) return [];
        const own = standing.filter((s) => s.cohortId === String(c._id));
        return {
          id: String(c._id),
          name: cohortName(c, programme.code),
          programmeName: programme.name,
          modules: programme.modules,
          currentModule: c.currentModule,
          yearOfStudy: c.yearOfStudy,
          active: own.length,
          // Everything up to and including the module they are in now.
          behind: own.filter((s) => s.outstanding.some((u) => u.moduleNumber <= c.currentModule)).length,
          ready: own.filter(isComplete).length,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  });
});

// GET /api/progression/completed — everyone who has completed, latest first.
router.get("/completed", adminOnly, async (_req, res) => {
  const records = (await Trainee.find({ status: "completed" }).sort({ completedOn: -1, firstName: 1, lastName: 1 }).populate(traineePopulate).lean()) as unknown as TraineeRecord[];
  const filter = { trainee: { $in: records.map((t) => t._id) } };
  const [official, certificates] = await Promise.all([
    Entry.find({ ...filter, outcome: "competent" }).select("trainee unit").lean(),
    Certificate.find(filter).select("trainee collectedOn").lean(),
  ]);
  res.json({
    trainees: records.map((t) => {
      const { id, admissionNo, phone, cohortName: cohort, programmeName, completedOn } = traineeView(t, "admin");
      const own = certificates.filter((c) => String(c.trainee) === id);
      return {
        id,
        name: [t.firstName, t.middleName, t.lastName].filter(Boolean).join(" "),
        admissionNo,
        phone,
        cohortName: cohort,
        programmeName,
        completedOn,
        officialUnits: new Set(official.filter((e) => String(e.trainee) === id).map((e) => String(e.unit))).size,
        certificate: own.length === 0 ? undefined : own.some((c) => !c.collectedOn) ? "waiting" : "collected",
      };
    }),
  });
});

// Who did it, by name. The super admin's name is only for the super admin.
async function runViews(runs: RunRecord[], cohortId: unknown, viewer: UserDoc) {
  const hidden = isSuperAdmin(viewer) ? {} : { isSuperAdmin: { $ne: true } };
  const people = await User.find({ _id: { $in: runs.flatMap((r) => [r.runBy, r.undoneBy]) }, ...hidden } as Record<string, unknown>).select("firstName lastName").lean();
  const names = new Map(people.map((p) => [String(p._id), `${p.firstName} ${p.lastName}`]));
  const latest = await latestRunId(cohortId);
  return runs.map((r) => ({
    id: String(r._id),
    kind: r.kind,
    fromModule: r.fromModule,
    toModule: r.toModule,
    fromYear: r.fromYear,
    toYear: r.toYear,
    completedOn: r.completedOn,
    finishedCohort: r.finishedCohort,
    entries: r.entries.map((e) => ({ traineeId: String(e.trainee), name: e.name, admissionNo: e.admissionNo, carried: e.carried })),
    at: r.createdAt,
    byName: names.get(String(r.runBy)),
    undoneAt: r.undoneAt,
    undoneByName: names.get(String(r.undoneBy)),
    canUndo: viewer.role === "admin" && String(r._id) === latest,
  }));
}

// GET /api/progression/cohorts/:id — the cohort, each trainee's outstanding units, and past steps.
router.get("/cohorts/:id", async (req, res) => {
  const { cohort, programme, name } = await openCohort(req.params.id, req.user!);
  const [standing, runs, attachments] = await Promise.all([
    loadStanding({ cohort: cohort._id, status: { $ne: "withdrawn" } }),
    ProgressionRun.find({ cohort: cohort._id }).sort({ createdAt: -1, _id: -1 }).lean() as unknown as Promise<RunRecord[]>,
    Attachment.find({ "result.outcome": "competent" }).distinct("trainee"),
  ]);
  const attached = new Set(attachments.map(String));
  res.json({
    today: today(),
    cohortId: cohort.id,
    cohortName: name,
    modules: programme.modules,
    currentModule: cohort.currentModule,
    yearOfStudy: cohort.yearOfStudy,
    isActive: cohort.isActive,
    trainees: standing.map((s) => ({ ...withoutLogin(s), complete: isComplete(s), attachmentDone: attached.has(s.id) })),
    runs: await runViews(runs, cohort._id, req.user!),
  });
});

router.post("/cohorts/:id/move", adminOnly, async (req, res) => {
  const { fromModule, yearOfStudy } = moveSchema.parse(req.body);
  const { cohort, programme, name } = await findCohort(req.params.id);
  const carrying = await moveCohort(cohort, programme.modules.length, fromModule, yearOfStudy, req.user!._id);
  res.locals.auditLabel = `${name}: module ${fromModule} to ${fromModule + 1}`;
  res.json({
    message: `${name} is now in module ${fromModule + 1}.${carrying > 0 ? ` ${carrying} ${carrying === 1 ? "trainee takes" : "trainees take"} outstanding units with them.` : ""}`,
  });
});

router.post("/cohorts/:id/complete", adminOnly, async (req, res) => {
  const { traineeIds, completedOn, finishCohort } = completeSchema.parse(req.body);
  const { cohort, name } = await findCohort(req.params.id);
  const count = await completeTrainees(cohort, traineeIds, completedOn, finishCohort, req.user!._id);
  res.locals.auditLabel = `${name}: ${count} completed`;
  res.json({ message: `${count} ${count === 1 ? "trainee" : "trainees"} marked as completed.${finishCohort ? ` ${name} has finished.` : ""}` });
});

router.post("/runs/:id/undo", adminOnly, async (req, res) => {
  const run = (await ProgressionRun.findById(req.params.id).lean().catch(() => null)) as unknown as RunRecord | null;
  if (!run) throw new ApiError(404, "That step was not found.");
  const { cohort, name } = await findCohort(run.cohort);
  const message = await undoRun(run, cohort, req.user!._id);
  res.locals.auditLabel = `${name}: ${run.kind === "module" ? `module ${run.fromModule} to ${run.toModule}` : `${run.entries.length} completed`}`;
  res.json({ message });
});

// ---------- Transcripts ----------

async function transcriptsOf(filter: Record<string, unknown>) {
  const trainees = await findForReport(filter);
  const [reports, recordOf, details, programmes, attachments] = await Promise.all([
    buildReports(trainees, false),
    officialRecords(trainees.map((t) => t._id), false),
    Trainee.find(filter).select("admissionDate status completedOn").lean(),
    Programme.find({ _id: { $in: trainees.map((t) => t.cohort?.programme?._id) } } as Record<string, unknown>).select("type").lean(),
    attachmentRows({ trainee: { $in: trainees.map((t) => t._id) }, result: { $exists: true } }, today()),
  ]);
  const detailsOf = new Map(details.map((d) => [String(d._id), d]));
  const typeOf = new Map(programmes.map((p) => [String(p._id), p.type]));
  return reports.map((report, i) => {
    const own = detailsOf.get(report.traineeId);
    return {
      report,
      isCdacc: typeOf.get(String(trainees[i].cohort?.programme?._id)) !== "short",
      official: recordOf(report.traineeId).entries,
      admissionDate: own?.admissionDate ?? undefined,
      status: own?.status ?? "active",
      completedOn: own?.completedOn ?? undefined,
      attachments: attachments.filter((a) => a.traineeId === report.traineeId).reverse(),
    };
  });
}

router.get("/trainees/:id/transcript.pdf", async (req, res) => {
  const trainee = await Trainee.findById(req.params.id).catch(() => null);
  if (!trainee) throw new ApiError(404, "Trainee not found.");
  if (!seesResults(req.user!, await Cohort.findById(trainee.cohort))) {
    throw new ApiError(403, "Only admins, the principal and her cohort's coordinator can print her transcript.");
  }
  sendPdf(res, await transcriptsPdf(await transcriptsOf({ _id: trainee._id })), `Transcript ${trainee.admissionNo}`);
});

// Everyone in the cohort who has completed, in one file.
router.get("/cohorts/:id/transcripts.pdf", async (req, res) => {
  const { cohort, name } = await openCohort(req.params.id, req.user!);
  const transcripts = await transcriptsOf({ cohort: cohort._id, status: "completed" });
  if (transcripts.length === 0) throw new ApiError(400, "Nobody in this cohort has completed yet.");
  sendPdf(res, await transcriptsPdf(transcripts), `Transcripts ${name}`);
});

export default router;
