// How far each trainee has got: the units of her programme the college has not yet found her
// Competent in. Decides who is carrying units forward and who has completed. CDACC's results are
// shown beside this but don't change it.
import { Attempt } from "../assessment/attempt.model.js";
import { personName } from "../assessment/markSheet.js";
import type { Outcome } from "../assessment/outcome.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { Unit } from "../programmes/unit.model.js";
import { Trainee, type TraineeRecord } from "../trainees/trainee.model.js";

type UnitLike = { _id: unknown; code: string; name: string; moduleNumber: number };
type AttemptLike = { trainee: unknown; unit: unknown; number: number; releasedAt?: Date | null; result?: { outcome: Outcome } };

export type OutstandingUnit = {
  code: string;
  name: string;
  moduleNumber: number;
  assessed: boolean; // she has a released result, Not Yet Competent
  waiting: boolean; // has marks that are not released yet
};

// Pure. Her latest released attempt counts, as everywhere else.
export function outstandingUnits(units: UnitLike[], attempts: AttemptLike[]): OutstandingUnit[] {
  return units.flatMap((unit) => {
    const own = attempts.filter((a) => String(a.unit) === String(unit._id));
    const last = own.filter((a) => a.releasedAt).sort((a, b) => a.number - b.number).at(-1);
    if (last?.result?.outcome === "competent") return [];
    return { code: unit.code, name: unit.name, moduleNumber: unit.moduleNumber, assessed: Boolean(last), waiting: own.some((a) => !a.releasedAt) };
  });
}

// A programme with no units yet can't be completed.
export const isComplete = (s: { unitCount: number; outstanding: unknown[] }) => s.unitCount > 0 && s.outstanding.length === 0;

export async function loadStanding(filter: Record<string, unknown>) {
  const trainees = (await Trainee.find(filter)
    .select("firstName middleName lastName admissionNo status cohort user")
    .sort({ firstName: 1, lastName: 1 })
    .lean()) as unknown as (Omit<TraineeRecord, "cohort" | "user"> & { cohort?: unknown; user?: unknown })[];
  const cohorts = await Cohort.find({ _id: { $in: trainees.map((t) => t.cohort) } } as Record<string, unknown>).select("programme").lean();
  const [units, attempts] = await Promise.all([
    Unit.find({ programme: { $in: cohorts.map((c) => c.programme) } }).select("code name moduleNumber programme").sort({ moduleNumber: 1, code: 1 }).lean(),
    Attempt.find({ trainee: { $in: trainees.map((t) => t._id) } }).select("trainee unit number releasedAt result.outcome").lean() as unknown as Promise<AttemptLike[]>,
  ]);
  const programmeOf = new Map(cohorts.map((c) => [String(c._id), String(c.programme)]));
  const attemptsBy = new Map<string, AttemptLike[]>();
  for (const a of attempts) attemptsBy.set(String(a.trainee), [...(attemptsBy.get(String(a.trainee)) ?? []), a]);

  return trainees.map((t) => {
    const programme = programmeOf.get(String(t.cohort));
    const own = units.filter((u) => String(u.programme) === programme);
    return {
      id: String(t._id),
      name: personName(t),
      admissionNo: t.admissionNo,
      status: t.status,
      cohortId: t.cohort ? String(t.cohort) : undefined,
      userId: t.user ? String(t.user) : undefined,
      unitCount: own.length,
      outstanding: outstandingUnits(own, attemptsBy.get(String(t._id)) ?? []),
    };
  });
}

export type Standing = Awaited<ReturnType<typeof loadStanding>>[number];
