// A cohort's results at a glance: every trainee against every unit of a module.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { CompetencyCell, CompetencyGridData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import { moduleName } from "../programmes/programmeOptions";
import { cohortReportsUrl, outcomeClass, outcomeName } from "./assessmentOptions";

const cellText = (cell?: CompetencyCell) => (cell?.outcome ? `${cell.outcome === "competent" ? "C" : "NYC"} ${cell.overall}%` : "");

const CompetencyGrid = () => {
  const { id } = useParams();
  const [data, setData] = useState<CompetencyGridData | null>(null);
  const [module, setModule] = useState<number | null>(null); // null until picked: then the cohort's current one
  const [error, setError] = useState("");

  useEffect(() => {
    api<CompetencyGridData>(`/assessment/cohorts/${id}/results`)
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the results.")));
  }, [id]);

  const back = <p><Link to={`/portal/cohorts/${id}`}>← {data?.cohortName ?? "Cohort"}</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading results…</p>}
      </div>
    );
  }

  const shown = module ?? data.currentModule; // 0 is all modules
  const units = data.units.filter((u) => shown === 0 || u.moduleNumber === shown);
  const competent = (cells: Record<string, CompetencyCell>) => units.filter((u) => cells[u.id]?.outcome === "competent").length;

  const downloadCsv = () => {
    const header = ["Admission no", "Name", ...units.map((u) => `${u.code} ${u.name}`), "Competent in", "Units"];
    const rows = data.trainees.map((t) => [t.admissionNo, t.name, ...units.map((u) => cellText(t.cells[u.id])), competent(t.cells), units.length]);
    downloadFile(`results-${data.cohortName.replace(/\s+/g, "-")}.csv`, [header, ...rows].map((row) => row.map(csvValue).join(",")).join("\r\n"), "text/csv");
  };

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>Results: {data.cohortName}</h2>
        {data.trainees.length > 0 && (
          <div className="portal-form__actions">
            <button type="button" className="portal-button portal-button--light" onClick={downloadCsv}>Download CSV</button>
            <a className="portal-button" href={cohortReportsUrl(data.cohortId)} target="_blank" rel="noreferrer">Progress reports (PDF)</a>
          </div>
        )}
      </div>
      <div className="portal-toolbar">
        <select aria-label="Module" value={shown} onChange={(e) => setModule(Number(e.target.value))}>
          {data.modules.map((_, i) => <option key={i} value={i + 1}>{moduleName(data.modules, i + 1)}</option>)}
          <option value={0}>All modules</option>
        </select>
      </div>
      <p className="portal-muted">
        C: Competent. NYC: Not Yet Competent. A dot (•) means marks are entered but not released. The latest released attempt is shown.
      </p>

      {units.length === 0 ? (
        <p className="portal-muted">This module has no units yet.</p>
      ) : data.trainees.length === 0 ? (
        <p className="portal-muted">This cohort has no trainees yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table competency-grid">
            <thead>
              <tr>
                <th>Trainee</th>
                {units.map((u) => (
                  <th key={u.id}>
                    <Link to={`/portal/cohorts/${id}/units/${u.id}/marks`}>{u.name}</Link>
                    <br />
                    <small>{u.code}</small>
                  </th>
                ))}
                <th>Competent in</th>
              </tr>
            </thead>
            <tbody>
              {data.trainees.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link to={`/portal/trainees/${t.id}`}>{t.name}</Link>
                    <br />
                    <small className="portal-muted">{t.admissionNo}</small>
                  </td>
                  {units.map((u) => {
                    const cell = t.cells[u.id];
                    return (
                      <td key={u.id}>
                        {cell?.outcome && (
                          <>
                            <span className={outcomeClass(cell.outcome)} title={outcomeName(cell.outcome)}>{cell.outcome === "competent" ? "C" : "NYC"}</span>{" "}
                            {cell.overall}%
                            {(cell.number ?? 1) > 1 && <small className="portal-muted"> (attempt {cell.number})</small>}
                          </>
                        )}
                        {cell?.waiting && <span title="Marks entered, not released"> •</span>}
                        {!cell?.outcome && !cell?.waiting && <span className="portal-muted">–</span>}
                      </td>
                    );
                  })}
                  <td>{competent(t.cells)} of {units.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CompetencyGrid;
