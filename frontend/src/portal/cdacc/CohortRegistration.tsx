// A cohort and CDACC: who is ready for which unit, who is registered, and the official results.
// Admins tick units here to put trainees on a series' list; other staff can only look.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { api } from "../../api/client";
import type { CohortRegistrationData, RegistrationCell } from "../../api/types";
import { errorText } from "../../utils/errors";
import { moduleName } from "../programmes/programmeOptions";
import { entryClass, entryName } from "./cdaccOptions";

const CohortRegistration = () => {
  const { id } = useParams();
  const [search] = useSearchParams();
  const [data, setData] = useState<CohortRegistrationData | null>(null);
  const [module, setModule] = useState<number | null>(null); // null until picked: then the cohort's current one
  const [seriesId, setSeriesId] = useState(search.get("series") ?? "");
  const [ticked, setTicked] = useState<Set<string>>(new Set()); // "traineeId|unitId"
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<CohortRegistrationData>(`/cdacc/cohorts/${id}`)), [id]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the registration.")));
  }, [load]);

  const back = <p><Link to={`/portal/cohorts/${id}`}>← {data?.cohortName ?? "Cohort"}</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading registration…</p>}
      </div>
    );
  }

  const shown = module ?? data.currentModule; // 0 is all modules
  const units = data.units.filter((u) => shown === 0 || u.moduleNumber === shown);
  const series = data.openSeries.find((s) => s.id === seriesId);
  const isReady = (trainee: CohortRegistrationData["trainees"][number], cell: RegistrationCell) =>
    !cell.blocked && cell.problems.length === 0 && trainee.missingDetails.length === 0;

  const pairs = data.trainees.flatMap((trainee) =>
    units.map((unit) => ({ key: `${trainee.id}|${unit.id}`, traineeId: trainee.id, unitId: unit.id, ready: isReady(trainee, trainee.cells[unit.id]) })),
  );
  const ready = pairs.filter((p) => p.ready);
  const picks = pairs.filter((p) => ticked.has(p.key)); // only what is on screen

  const toggle = (key: string) => {
    const next = new Set(ticked);
    if (!next.delete(key)) next.add(key);
    setTicked(next);
  };

  const add = async () => {
    if (!series) return;
    const notReady = picks.filter((p) => !p.ready).length;
    if (notReady > 0 && !window.confirm(`${notReady} of the ${picks.length} ticked ${notReady === 1 ? "is" : "are"} not ready. Add them to ${series.name} anyway?`)) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const body = { cohortId: data.cohortId, picks: picks.map(({ traineeId, unitId }) => ({ traineeId, unitId })), allowNotReady: notReady > 0 };
      const result = await api<{ message: string }>(`/cdacc/series/${series.id}/entries`, { method: "POST", body });
      setTicked(new Set());
      await load();
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not add them."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>CDACC: {data.cohortName}</h2>
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message} {series && <Link to={`/portal/cdacc/${series.id}`}>Open the list</Link>}</p>}
      {!data.isCdacc ? (
        <p className="portal-notice">This is one of the college's own courses, so its trainees are not registered with CDACC.</p>
      ) : (
        <>
          <div className="portal-toolbar">
            <select aria-label="Module" value={shown} onChange={(e) => setModule(Number(e.target.value))}>
              {data.modules.map((_, i) => <option key={i} value={i + 1}>{moduleName(data.modules, i + 1)}</option>)}
              <option value={0}>All modules</option>
            </select>
            {data.openSeries.length > 0 && (
              <select aria-label="Series" value={series ? seriesId : ""} onChange={(e) => setSeriesId(e.target.value)}>
                <option value="">Pick a series to add to</option>
                {data.openSeries.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
          </div>
          {units.length === 0 ? (
            <p className="portal-muted">There are no units here.</p>
          ) : data.trainees.length === 0 ? (
            <p className="portal-muted">This cohort has no trainees yet.</p>
          ) : (
            <>
              {series && (
                <div className="cdacc-actions">
                  <button type="button" className="portal-button" disabled={saving || picks.length === 0} onClick={add}>
                    {saving ? "Adding…" : `Add ${picks.length || ""} to ${series.name}`}
                  </button>
                  <button type="button" className="link-button" disabled={ready.length === 0} onClick={() => setTicked(new Set(ready.map((p) => p.key)))}>
                    Tick all {ready.length} ready
                  </button>
                  {picks.length > 0 && <button type="button" className="link-button" onClick={() => setTicked(new Set())}>Clear</button>}
                </div>
              )}
              <p className="portal-muted">“Ready” means her details, the college's own result and her evidence are all in order. Results shown here are CDACC's.</p>
              <div className="portal-table-wrap">
                <table className="portal-table competency-grid">
                  <thead>
                    <tr>
                      <th>Trainee</th>
                      {units.map((u) => <th key={u.id}>{u.name}<br /><small>{u.code}</small></th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {data.trainees.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <Link to={`/portal/trainees/${t.id}`}>{t.name}</Link>
                          <br />
                          <small className="portal-muted">{t.admissionNo}{t.status !== "active" && ` · ${t.status}`}</small>
                          {t.missingDetails.length > 0 && <small className="cdacc-missing">Missing: {t.missingDetails.join(", ")}</small>}
                        </td>
                        {units.map((u) => {
                          const cell = t.cells[u.id];
                          const key = `${t.id}|${u.id}`;
                          return (
                            <td key={u.id}>
                              {cell.entry && (
                                <div>
                                  <span className={entryClass(cell.entry)}>{entryName(cell.entry)}</span>
                                  <br />
                                  <small className="portal-muted">{cell.entry.seriesName}</small>
                                </div>
                              )}
                              {!cell.blocked && (
                                <label className="cdacc-pick">
                                  {series && <input type="checkbox" aria-label={`${t.name}, ${u.name}`} checked={ticked.has(key)} onChange={() => toggle(key)} />}
                                  {isReady(t, cell) ? <strong>Ready</strong> : <span className="portal-muted">{cell.problems.length > 0 ? cell.problems.join(", ") : "Details missing"}</span>}
                                </label>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default CohortRegistration;
