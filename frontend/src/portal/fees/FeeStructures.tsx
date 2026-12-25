// What each programme pays each term. Pressing an amount opens it for changing.
import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";
import type { FeeStructure, ProgrammeRow } from "../../api/types";
import { errorText } from "../../utils/errors";
import StructureForm from "./StructureForm";
import { amountText, feeYears, terms, yearNow } from "./feeOptions";

type Open = { programmeId: string; programmeName: string; yearOfStudy: number; term: number };

const FeeStructures = () => {
  const [year, setYear] = useState(yearNow());
  const [programmes, setProgrammes] = useState<ProgrammeRow[] | null>(null);
  const [structures, setStructures] = useState<FeeStructure[] | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setStructures((await api<{ structures: FeeStructure[] }>(`/fees/structures?year=${year}`)).structures), [year]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the fees.")));
  }, [load]);
  useEffect(() => {
    api<{ programmes: ProgrammeRow[] }>("/programmes")
      .then((data) => setProgrammes(data.programmes))
      .catch((err) => setError(errorText(err, "Could not load the programmes.")));
  }, []);

  const find = (programmeId: string, yearOfStudy: number, term: number) =>
    structures?.find((s) => s.programmeId === programmeId && s.yearOfStudy === yearOfStudy && s.term === term);

  // Each year the course lasts, and any later year that has fees anyway.
  const yearsOf = (p: ProgrammeRow) => {
    const withFees = (structures ?? []).filter((s) => s.programmeId === p.id).map((s) => s.yearOfStudy);
    const last = Math.max(Math.ceil((p.durationMonths ?? 12) / 12), ...withFees);
    return Array.from({ length: last }, (_, i) => i + 1);
  };
  const rows = (programmes ?? [])
    .filter((p) => p.isActive || structures?.some((s) => s.programmeId === p.id))
    .flatMap((p) => yearsOf(p).map((yearOfStudy) => ({ programme: p, yearOfStudy })));

  const done = async (doneMessage: string) => {
    setOpen(null);
    setError("");
    await load().catch((err) => setError(errorText(err, "Saved, but the page could not be reloaded.")));
    setMessage(doneMessage);
  };

  const copy = async () => {
    setMessage("");
    setError("");
    try {
      await done((await api<{ message: string }>("/fees/structures/copy", { method: "POST", body: { fromYear: year - 1, toYear: year } })).message);
    } catch (err) {
      setError(errorText(err, "Could not copy the fees."));
    }
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Fee Structures</h2>
        <button type="button" className="portal-button portal-button--light" onClick={copy}>Copy from {year - 1}</button>
      </div>
      <div className="portal-toolbar">
        <select aria-label="Year" value={year} onChange={(e) => { setStructures(null); setOpen(null); setMessage(""); setYear(Number(e.target.value)); }}>
          {feeYears().map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      <p className="portal-muted">What a trainee pays each term, in KES. Press an amount to change it. Trainees are billed by the year of study set on their cohort.</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {open && (
        <StructureForm
          key={`${open.programmeId}-${open.yearOfStudy}-${open.term}`}
          {...open}
          year={year}
          items={find(open.programmeId, open.yearOfStudy, open.term)?.items ?? []}
          onSaved={done}
          onCancel={() => setOpen(null)}
        />
      )}
      {!programmes || !structures ? (
        !error && <p className="portal-muted">Loading fees…</p>
      ) : rows.length === 0 ? (
        <p className="portal-muted">There are no programmes yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Programme</th><th>Year</th>{terms.map((t) => <th key={t}>Term {t}</th>)}<th>Whole year</th></tr></thead>
            <tbody>
              {rows.map(({ programme: p, yearOfStudy }) => {
                const cells = terms.map((term) => ({ term, fees: find(p.id, yearOfStudy, term) }));
                return (
                  <tr key={`${p.id}-${yearOfStudy}`}>
                    <td>{p.name}</td>
                    <td>{yearOfStudy}</td>
                    {cells.map(({ term, fees }) => (
                      <td key={term}>
                        <button
                          type="button"
                          className="link-button fee-cell"
                          aria-label={`${p.name}, year ${yearOfStudy}, term ${term}`}
                          onClick={() => { setMessage(""); setOpen({ programmeId: p.id, programmeName: p.name, yearOfStudy, term }); }}
                        >
                          {fees ? amountText(fees.total) : "Set"}
                        </button>
                      </td>
                    ))}
                    <td>{amountText(cells.reduce((sum, c) => sum + (c.fees?.total ?? 0), 0))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default FeeStructures;
