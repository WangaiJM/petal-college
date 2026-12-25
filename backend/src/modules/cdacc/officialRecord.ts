// A trainee's registrations, official results and certificates, for her record and her own page.
import { Unit, unitView } from "../programmes/unit.model.js";
import { Certificate, certificateView, type CertificateRecord } from "./certificate.model.js";
import { findEntries } from "./entry.model.js";
import { Series } from "./series.model.js";

// forStaff: also those not entered in CDACC's portal yet, which may still change.
export async function officialRecords(traineeIds: unknown[], forStaff: boolean) {
  const filter = { trainee: { $in: traineeIds } } as Record<string, unknown>;
  const [entries, certificates] = await Promise.all([
    findEntries(forStaff ? filter : { ...filter, registeredOn: { $ne: null } }),
    Certificate.find(filter).sort({ receivedOn: 1 }).lean() as unknown as Promise<CertificateRecord[]>,
  ]);
  const [units, series] = await Promise.all([
    Unit.find({ _id: { $in: entries.map((e) => e.unit) } } as Record<string, unknown>).lean(),
    Series.find({ _id: { $in: entries.map((e) => e.series) } } as Record<string, unknown>).lean(),
  ]);
  const unitById = new Map(units.map((u) => [String(u._id), unitView(u)]));
  const seriesById = new Map(series.map((s) => [String(s._id), s.name]));

  return (traineeId: unknown) => ({
    entries: entries
      .filter((e) => String(e.trainee) === String(traineeId))
      .flatMap((e) => {
        const unit = unitById.get(String(e.unit));
        if (!unit) return [];
        return { id: String(e._id), unit, seriesName: seriesById.get(String(e.series)) ?? "", registeredOn: e.registeredOn, outcome: e.outcome, grade: e.grade, resultOn: e.resultOn };
      })
      .sort((a, b) => a.unit.moduleNumber - b.unit.moduleNumber || a.unit.code.localeCompare(b.unit.code)),
    certificates: certificates.filter((c) => String(c.trainee) === String(traineeId)).map((c) => certificateView(c, forStaff)),
  });
}
