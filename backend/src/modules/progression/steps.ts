// The three things that change records: moving a cohort to its next module, marking trainees as
// completed, and undoing either.
import { ApiError } from "../../utils/ApiError.js";
import { holdsCertificate } from "../certificates/collegeCertificate.model.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import { User } from "../users/user.model.js";
import { ProgressionRun, type RunRecord } from "./progressionRun.model.js";
import { isComplete, loadStanding } from "./standing.js";

type CohortLike = { _id: unknown; currentModule: number; yearOfStudy: number; isActive: boolean };

const CHANGED = "This cohort has changed since you opened the page. Reload it and look again.";
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// fromModule is the module the page showed, so that pressing twice can't move the cohort two modules.
export async function moveCohort(cohort: CohortLike, moduleCount: number, fromModule: number, toYear: number, runBy: unknown) {
  if (!cohort.isActive) throw new ApiError(400, "This cohort has finished.");
  if (cohort.currentModule !== fromModule) throw new ApiError(409, CHANGED);
  if (fromModule >= moduleCount) throw new ApiError(400, "This is the last module.");
  if (toYear < cohort.yearOfStudy || toYear > cohort.yearOfStudy + 1) throw new ApiError(400, "The year of study can stay the same or go up by one.");

  const carrying = (await loadStanding({ cohort: cohort._id, status: { $in: ["active", "deferred"] } }))
    .map((s) => ({ ...s, outstanding: s.outstanding.filter((u) => u.moduleNumber <= fromModule) }))
    .filter((s) => s.outstanding.length > 0);

  // The log is saved first, so the step can be undone if anything after it fails.
  const run = await ProgressionRun.create({
    cohort: cohort._id,
    kind: "module",
    fromModule,
    toModule: fromModule + 1,
    fromYear: cohort.yearOfStudy,
    toYear,
    entries: carrying.map((s) => ({ trainee: s.id, name: s.name, admissionNo: s.admissionNo, carried: s.outstanding.map((u) => u.name) })),
    runBy,
  } as Record<string, unknown>);
  const moved = await Cohort.updateOne({ _id: cohort._id, currentModule: fromModule, isActive: true } as Record<string, unknown>, { currentModule: fromModule + 1, yearOfStudy: toYear });
  if (moved.matchedCount === 0) {
    await ProgressionRun.deleteOne({ _id: run._id });
    throw new ApiError(409, CHANGED);
  }
  return carrying.length;
}

export async function completeTrainees(cohort: CohortLike, wanted: string[], completedOn: string, finishCohort: boolean, runBy: unknown) {
  const ids = new Set(wanted);
  const everyone = await loadStanding({ cohort: cohort._id, status: { $in: ["active", "deferred"] } });
  const picked = everyone.filter((s) => ids.has(s.id) && s.status === "active" && isComplete(s));
  if (picked.length !== ids.size) throw new ApiError(409, "Some of these can no longer be marked as completed. Reload the page and look again.");
  const staying = everyone.length - picked.length;
  if (finishCohort && staying > 0) {
    throw new ApiError(400, `${plural(staying, "trainee")} would still be in this cohort, so it can't be marked as finished yet.`);
  }

  // Only logins that are on now, so undoing switches just those back on.
  const logins = await User.find({ _id: { $in: picked.map((s) => s.userId) }, isActive: true } as Record<string, unknown>).select("_id").lean();
  const on = new Set(logins.map((u) => String(u._id)));
  await ProgressionRun.create({
    cohort: cohort._id,
    kind: "completion",
    completedOn,
    finishedCohort: finishCohort && cohort.isActive,
    entries: picked.map((s) => ({ trainee: s.id, name: s.name, admissionNo: s.admissionNo, loginOff: s.userId && on.has(s.userId) ? s.userId : undefined })),
    runBy,
  } as Record<string, unknown>);
  await Trainee.updateMany({ _id: { $in: picked.map((s) => s.id) }, status: "active" } as Record<string, unknown>, { status: "completed", completedOn });
  await User.updateMany({ _id: { $in: [...on] } } as Record<string, unknown>, { isActive: false });
  if (finishCohort) await Cohort.updateOne({ _id: cohort._id } as Record<string, unknown>, { isActive: false });
  return picked.length;
}

// Only a cohort's latest step that still stands can be undone, so they are undone in reverse order.
export async function latestRunId(cohortId: unknown) {
  const latest = await ProgressionRun.findOne({ cohort: cohortId, undoneAt: null } as Record<string, unknown>).sort({ createdAt: -1, _id: -1 }).select("_id").lean();
  return latest ? String(latest._id) : undefined;
}

export async function undoRun(run: RunRecord, cohort: CohortLike, undoneBy: unknown) {
  if (run.undoneAt) throw new ApiError(400, "This has already been undone.");
  if ((await latestRunId(run.cohort)) !== String(run._id)) throw new ApiError(400, "Undo this cohort's later step first.");
  const markUndone = () => ProgressionRun.updateOne({ _id: run._id } as Record<string, unknown>, { undoneAt: new Date(), undoneBy } as Record<string, unknown>);

  if (run.kind === "module") {
    const back = await Cohort.updateOne(
      { _id: cohort._id, currentModule: run.toModule, yearOfStudy: run.toYear, isActive: true } as Record<string, unknown>,
      { currentModule: run.fromModule, yearOfStudy: run.fromYear },
    );
    if (back.matchedCount === 0) throw new ApiError(400, "The cohort was edited after this step, so it can't be undone here. Correct the cohort with Edit cohort instead.");
    await markUndone();
    return `Undone: the cohort is back in module ${run.fromModule}.`;
  }

  if (await holdsCertificate(run.entries.map((e) => e.trainee))) {
    throw new ApiError(400, "Some of them have a short-course certificate. Cancel the certificates first, under Short Course Certificates.");
  }

  // Someone whose status was changed by hand since then is left as she is.
  const still = await Trainee.find({ _id: { $in: run.entries.map((e) => e.trainee) }, status: "completed" } as Record<string, unknown>).select("_id").lean();
  const stillIds = new Set(still.map((t) => String(t._id)));
  const back = run.entries.filter((e) => stillIds.has(String(e.trainee)));
  await Trainee.updateMany({ _id: { $in: back.map((e) => e.trainee) } } as Record<string, unknown>, { $set: { status: "active" }, $unset: { completedOn: 1 } });
  await User.updateMany({ _id: { $in: back.flatMap((e) => e.loginOff ?? []) } } as Record<string, unknown>, { isActive: true });
  if (run.finishedCohort) await Cohort.updateOne({ _id: cohort._id } as Record<string, unknown>, { isActive: true });
  await markUndone();
  const left = run.entries.length - back.length;
  return `Undone: ${plural(back.length, "trainee")} active again.${left > 0 ? ` ${left} left as ${left === 1 ? "she is" : "they are"}, because ${left === 1 ? "her" : "their"} status was changed since.` : ""}`;
}
