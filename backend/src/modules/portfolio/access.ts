// Who may do what with a trainee's evidence. Every route asks here.
//
// The unit's trainer and admins upload, accept and return. The trainee uploads her own once the
// college has opened that. The cohort's internal verifier signs off, but never work they judged
// themselves. The coordinator and the principal look.
import { isPrincipal } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { UnitTrainer } from "../cohorts/unitTrainer.model.js";
import { Programme } from "../programmes/programme.model.js";
import { Unit, checklistOf } from "../programmes/unit.model.js";
import { Trainee, hasLeft, traineeLabel } from "../trainees/trainee.model.js";
import type { UserDoc } from "../users/user.model.js";
import { findEvidence } from "./evidence.model.js";
import { loadSettings } from "./settings.model.js";
import { findVerifications } from "./verification.model.js";

export const isPerson = (user: UserDoc, id: unknown) => Boolean(id) && String(id) === user.id;

export async function findCohort(id: unknown) {
  const cohort = await Cohort.findById(id).catch(() => null);
  const programme = cohort && (await Programme.findById(cohort.programme));
  if (!cohort || !programme) throw new ApiError(404, "Cohort not found.");
  return { cohort, programme, name: cohortName(cohort, programme.code) };
}

// The whole cohort's evidence: admins, the principal, its coordinator and its internal verifier.
export function seesCohort(user: UserDoc, cohort: { coordinator?: unknown; verifier?: unknown }) {
  return isPrincipal(user) || (user.role === "staff" && (isPerson(user, cohort.coordinator) || isPerson(user, cohort.verifier)));
}

export async function isTrainerOf(user: UserDoc, cohortId: unknown, unitId: unknown) {
  return Boolean(await UnitTrainer.exists({ cohort: cohortId, unit: unitId, trainer: user._id } as Record<string, unknown>));
}

// One trainee's evidence in one unit, and what this person may do with it.
export async function openPortfolio(traineeId: unknown, unitId: unknown, user: UserDoc) {
  const trainee = await Trainee.findById(traineeId).catch(() => null);
  const isHers = Boolean(trainee) && user.role === "trainee" && isPerson(user, trainee!.user);
  const isStaff = user.role === "admin" || user.role === "staff";
  if (!trainee || (!isHers && !isStaff)) throw new ApiError(404, "Trainee not found.");
  const unit = await Unit.findById(unitId).catch(() => null);
  if (!unit) throw new ApiError(404, "Unit not found.");

  const [cohort, evidence, [verification], settings] = await Promise.all([
    Cohort.findById(trainee.cohort),
    findEvidence({ trainee: trainee._id, unit: unit._id }),
    findVerifications({ trainee: trainee._id, unit: unit._id }),
    loadSettings(),
  ]);
  const inProgramme = Boolean(cohort) && String(cohort!.programme) === String(unit.programme);
  if (!inProgramme && evidence.length === 0) throw new ApiError(404, "This unit is not in her programme.");

  const isTrainer = Boolean(cohort) && (await isTrainerOf(user, cohort!._id, unit._id));
  const judges = user.role === "admin" || isTrainer;
  if (isStaff && !judges && !(cohort && seesCohort(user, cohort))) throw new ApiError(403, "You don't train this unit in her cohort.");

  // Why nobody can change it now, or undefined.
  let locked: string | undefined;
  if (!inProgramme) locked = "This unit is from a programme she has left.";
  else if (hasLeft(trainee.status)) locked = "She has left the college.";
  else if (verification?.status === "agreed") locked = "The internal verifier has signed this off, so it can't be changed.";

  const isVerifier = Boolean(cohort) && isPerson(user, cohort!.verifier);
  const judgedIt = isTrainer || evidence.some((e) => isPerson(user, e.decidedBy));
  return {
    trainee,
    unit,
    cohort,
    items: checklistOf(unit),
    evidence,
    verification,
    locked,
    isHers,
    judges,
    isVerifier,
    judgedIt,
    canUpload: !locked && (judges || (isHers && settings.traineeUploads)),
    canDecide: !locked && judges,
    // Even after she has left: her evidence may still be sampled.
    canVerify: inProgramme && isVerifier && !judgedIt,
    uploadsOpen: settings.traineeUploads,
    label: `${traineeLabel(trainee)}: ${unit.name}`,
  };
}

export type Portfolio = Awaited<ReturnType<typeof openPortfolio>>;
