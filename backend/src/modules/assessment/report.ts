// A trainee's results in every unit of her programme. Used by her results page, her record, the
// cohort's competency grid and the PDF progress report, so they always show the same thing.
import { cohortName } from "../cohorts/cohort.model.js";
import { Unit, unitView, unitsOf } from "../programmes/unit.model.js";
import { Trainee, type TraineeRecord } from "../trainees/trainee.model.js";
import { findAttempts, type AttemptRecord } from "./attempt.model.js";
import { personName } from "./markSheet.js";

type ReportTrainee = Omit<TraineeRecord, "cohort"> & {
  cohort?: (NonNullable<TraineeRecord["cohort"]> & { programme: { _id: unknown; name: string; code: string; modules: string[] } | null }) | null;
};

export async function findForReport(filter: Record<string, unknown>) {
  return (await Trainee.find(filter)
    .select("firstName middleName lastName admissionNo status cdaccRegNo cohort")
    .sort({ firstName: 1, lastName: 1 })
    .populate({ path: "cohort", populate: { path: "programme", select: "name code modules" } })
    .lean()) as unknown as ReportTrainee[];
}

const released = (a: AttemptRecord) => ({ id: String(a._id), number: a.number, releasedAt: a.releasedAt, comment: a.comment, result: a.result! });

// withWaiting: say which units have marks that are not released yet. Never for trainees and guardians.
export async function buildReports(trainees: ReportTrainee[], withWaiting: boolean) {
  const attempts = await findAttempts({ trainee: { $in: trainees.map((t) => t._id) } });
  const attemptsBy = new Map<string, AttemptRecord[]>(); // by trainee and unit
  for (const a of attempts) {
    const key = `${a.trainee}|${a.unit}`;
    attemptsBy.set(key, [...(attemptsBy.get(key) ?? []), a]);
  }

  const programmeIds = [...new Set(trainees.flatMap((t) => (t.cohort?.programme ? String(t.cohort.programme._id) : [])))];
  const unitsBy = new Map(await Promise.all(programmeIds.map(async (id) => [id, await unitsOf(id)] as const)));
  // Units from a programme she has since left.
  const assessed = await Unit.find({ _id: { $in: attempts.map((a) => a.unit) } } as Record<string, unknown>).lean();

  return trainees.map((t) => {
    const programme = t.cohort?.programme;
    const own = programme ? unitsBy.get(String(programme._id)) ?? [] : [];
    const ownIds = new Set(own.map((u) => String(u._id)));
    const results = (unit: (typeof own)[number]) => {
      const list = attemptsBy.get(`${t._id}|${unit._id}`) ?? [];
      return { unit: unitView(unit), attempts: list.filter((a) => a.releasedAt).map(released), waiting: withWaiting && list.some((a) => !a.releasedAt) };
    };
    const units = own.map(results);
    const others = assessed.filter((u) => !ownIds.has(String(u._id))).map(results).filter((r) => r.attempts.length > 0);
    return {
      traineeId: String(t._id),
      name: personName(t),
      admissionNo: t.admissionNo,
      cdaccRegNo: t.cdaccRegNo,
      cohortName: t.cohort ? cohortName(t.cohort, programme?.code ?? "") : undefined,
      programmeName: programme?.name,
      modules: programme?.modules ?? [],
      currentModule: t.cohort?.currentModule,
      units,
      otherUnits: others,
      competentCount: units.filter((u) => u.attempts.at(-1)?.result.outcome === "competent").length,
    };
  });
}

export type TraineeReport = Awaited<ReturnType<typeof buildReports>>[number];
