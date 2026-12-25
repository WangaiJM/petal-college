// Every trainee of a cohort against every unit: is she ready, already entered, or done?
import { findAttempts } from "../assessment/attempt.model.js";
import { personName } from "../assessment/markSheet.js";
import { totalsOf } from "../fees/statement.js";
import { findEvidence } from "../portfolio/evidence.model.js";
import { summarise } from "../portfolio/summary.js";
import { findVerifications } from "../portfolio/verification.model.js";
import { checklistOf } from "../programmes/unit.model.js";
import { Trainee, type TraineeRecord } from "../trainees/trainee.model.js";
import { findEntries } from "./entry.model.js";
import { blockedBecause, missingDetails, unitProblems } from "./readiness.js";
import { loadChecks } from "./settings.model.js";

type UnitLike = { _id: unknown; evidence?: unknown };

// Groups records by trainee and unit, keeping their order.
function byTraineeAndUnit<T extends { trainee: unknown; unit: unknown }>(records: T[]) {
  const groups = new Map<string, T[]>();
  for (const record of records) {
    const key = `${record.trainee}|${record.unit}`;
    groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  return groups;
}

// Withdrawn trainees are left out. Completed ones stay: they may still sit a unit again.
export async function loadReadiness(cohortId: unknown, units: UnitLike[]) {
  const [trainees, checks] = await Promise.all([
    Trainee.find({ cohort: cohortId, status: { $ne: "withdrawn" } } as Record<string, unknown>).sort({ firstName: 1, lastName: 1 }).lean() as unknown as Promise<TraineeRecord[]>,
    loadChecks(),
  ]);
  const filter = { trainee: { $in: trainees.map((t) => t._id) }, unit: { $in: units.map((u) => u._id) } };
  const [attempts, evidence, verifications, entries, feesOf] = await Promise.all([
    findAttempts({ ...filter, releasedAt: { $ne: null } }),
    findEvidence(filter),
    findVerifications(filter),
    findEntries(filter),
    totalsOf(trainees.map((t) => t._id)),
  ]);
  const attemptsBy = byTraineeAndUnit(attempts);
  const evidenceBy = byTraineeAndUnit(evidence);
  const verificationsBy = byTraineeAndUnit(verifications);
  const entriesBy = byTraineeAndUnit(entries);

  return trainees.map((t) => ({
    id: String(t._id),
    name: personName(t),
    admissionNo: t.admissionNo,
    status: t.status,
    missingDetails: missingDetails(t, checks),
    units: units.map((unit) => {
      const key = `${t._id}|${unit._id}`;
      const own = entriesBy.get(key) ?? [];
      const checklist = checklistOf(unit);
      const problems = unitProblems(
        {
          outcome: attemptsBy.get(key)?.at(-1)?.result?.outcome,
          hasChecklist: checklist.length > 0,
          portfolioComplete: summarise(checklist, evidenceBy.get(key) ?? []).complete,
          verifierWantsAction: verificationsBy.get(key)?.[0].status === "action",
          owesFees: feesOf(t._id).balance > 0,
        },
        checks,
      );
      return { unitId: String(unit._id), problems, blocked: blockedBecause(own), entry: own.at(-1) };
    }),
  }));
}
