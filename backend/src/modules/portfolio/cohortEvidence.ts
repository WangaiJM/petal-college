// The evidence of a whole cohort, for the grid, the missing-evidence list and the unit pages.
import { personName } from "../assessment/markSheet.js";
import { checklistOf } from "../programmes/unit.model.js";
import { Trainee, hasLeft } from "../trainees/trainee.model.js";
import { findEvidence } from "./evidence.model.js";
import { summarise } from "./summary.js";
import { findVerifications } from "./verification.model.js";

type Named = { _id: unknown; firstName: string; middleName?: string | null; lastName: string; admissionNo: string; status: string };
type UnitLike = { _id: unknown; evidence?: unknown };

// Everyone in the cohort now. Those who have left are listed only if they gave evidence.
export async function loadCohortEvidence(cohortId: unknown, units: UnitLike[]) {
  const trainees = (await Trainee.find({ cohort: cohortId } as Record<string, unknown>)
    .select("firstName middleName lastName admissionNo status")
    .sort({ firstName: 1, lastName: 1 })
    .lean()) as unknown as Named[];
  const filter = { trainee: { $in: trainees.map((t) => t._id) }, unit: { $in: units.map((u) => u._id) } };
  const [evidence, verifications] = await Promise.all([findEvidence(filter), findVerifications(filter)]);

  const filesBy = new Map<string, typeof evidence>(); // by trainee and unit
  for (const file of evidence) {
    const key = `${file.trainee}|${file.unit}`;
    filesBy.set(key, [...(filesBy.get(key) ?? []), file]);
  }
  const verificationBy = new Map(verifications.map((v) => [`${v.trainee}|${v.unit}`, v]));

  return trainees
    .map((t) => ({
      id: String(t._id),
      name: personName(t),
      admissionNo: t.admissionNo,
      hasLeft: hasLeft(t.status),
      units: units.map((unit) => {
        const key = `${t._id}|${unit._id}`;
        const files = filesBy.get(key) ?? [];
        return { unitId: String(unit._id), files, summary: summarise(checklistOf(unit), files), verification: verificationBy.get(key)?.status };
      }),
    }))
    .filter((t) => !t.hasLeft || t.units.some((u) => u.files.length > 0));
}
