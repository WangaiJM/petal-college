// A cohort's evidence at a glance, and the list of what is still missing.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { CohortPortfolioData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import { moduleName } from "../programmes/programmeOptions";
import { missingText, statusName, verificationName } from "./portfolioOptions";

const CohortPortfolio = () => {
  const { id } = useParams();
  const [data, setData] = useState<CohortPortfolioData | null>(null);
  const [module, setModule] = useState<number | null>(null); // null until picked: then the cohort's current one
  const [view, setView] = useState<"grid" | "missing">("grid");
  const [error, setError] = useState("");

  useEffect(() => {
    api<CohortPortfolioData>(`/portfolio/cohorts/${id}`)
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the evidence.")));
  }, [id]);

  const back = <p><Link to={`/portal/cohorts/${id}`}>← {data?.cohortName ?? "Cohort"}</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading evidence…</p>}
      </div>
    );
  }

  const shown = module ?? data.currentModule; // 0 is all modules
  // Units without a checklist ask for nothing, so they have no column.
  const inModule = data.units.filter((u) => shown === 0 || u.moduleNumber === shown);
  const units = inModule.filter((u) => u.itemCount > 0);
  const withoutList = inModule.length - units.length;
  // Those who have left won't bring anything more.
  const missing = data.trainees
    .filter((t) => !t.hasLeft)
    .flatMap((t) => units.filter((u) => t.cells[u.id].missing.length > 0).map((u) => ({ trainee: t, unit: u, cell: t.cells[u.id] })));

  const downloadCsv = () => {
    const header = ["Admission no", "Name", "Unit code", "Unit", "Item", "Status"];
    const rows = missing.flatMap(({ trainee, unit, cell }) =>
      cell.missing.map((m) => [trainee.admissionNo, trainee.name, unit.code, unit.name, m.name, statusName[m.status]]),
    );
    downloadFile(`missing-evidence-${data.cohortName.replace(/\s+/g, "-")}.csv`, [header, ...rows].map((row) => row.map(csvValue).join(",")).join("\r\n"), "text/csv");
  };

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>Evidence: {data.cohortName}</h2>
        {view === "missing" && missing.length > 0 && (
          <button type="button" className="portal-button portal-button--light" onClick={downloadCsv}>Download CSV</button>
        )}
      </div>
      <div className="portal-toolbar">
        <select aria-label="Module" value={shown} onChange={(e) => setModule(Number(e.target.value))}>
          {data.modules.map((_, i) => <option key={i} value={i + 1}>{moduleName(data.modules, i + 1)}</option>)}
          <option value={0}>All modules</option>
        </select>
      </div>
      <div className="filter-pills">
        <button type="button" className={view === "grid" ? "is-active" : undefined} aria-pressed={view === "grid"} onClick={() => setView("grid")}>All trainees</button>
        <button type="button" className={view === "missing" ? "is-active" : undefined} aria-pressed={view === "missing"} onClick={() => setView("missing")}>Missing evidence</button>
      </div>
      {withoutList > 0 && (
        <p className="portal-muted">{withoutList} {withoutList === 1 ? "unit has" : "units have"} no evidence checklist yet, so {withoutList === 1 ? "it is" : "they are"} not shown.</p>
      )}

      {units.length === 0 ? (
        <p className="portal-notice">No unit here has an evidence checklist yet. An admin sets them on the programme's page.</p>
      ) : data.trainees.length === 0 ? (
        <p className="portal-muted">This cohort has no trainees yet.</p>
      ) : view === "missing" ? (
        missing.length === 0 ? (
          <p className="portal-success">Every required item has been accepted.</p>
        ) : (
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead><tr><th>Trainee</th><th>Unit</th><th>Not accepted yet</th></tr></thead>
              <tbody>
                {missing.map(({ trainee, unit, cell }) => (
                  <tr key={trainee.id + unit.id}>
                    <td>{trainee.name}<br /><small className="portal-muted">{trainee.admissionNo}</small></td>
                    <td><Link to={`/portal/trainees/${trainee.id}/units/${unit.id}/evidence`}>{unit.name}</Link></td>
                    <td>{missingText(cell)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <>
          <p className="portal-muted">Required items accepted, out of those needed. A dot (•) means files are waiting to be checked.</p>
          <div className="portal-table-wrap">
            <table className="portal-table competency-grid">
              <thead>
                <tr>
                  <th>Trainee</th>
                  {units.map((u) => (
                    <th key={u.id}>
                      <Link to={`/portal/cohorts/${id}/units/${u.id}/evidence`}>{u.name}</Link>
                      <br />
                      <small>{u.code}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.trainees.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <Link to={`/portal/trainees/${t.id}`}>{t.name}</Link>
                      <br />
                      <small className="portal-muted">{t.admissionNo}{t.hasLeft && " · has left"}</small>
                    </td>
                    {units.map((u) => {
                      const cell = t.cells[u.id];
                      return (
                        <td key={u.id}>
                          <Link to={`/portal/trainees/${t.id}/units/${u.id}/evidence`} aria-label={`${t.name}, ${u.name}: ${cell.accepted} of ${cell.needed}`}>
                            <span className={`portal-status${cell.complete ? " portal-status--live" : ""}`}>{cell.accepted} of {cell.needed}</span>
                          </Link>
                          {cell.waiting > 0 && <span title={`${cell.waiting} to check`}> •</span>}
                          {cell.verification && <><br /><small className="portal-muted">{verificationName[cell.verification]}</small></>}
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
    </div>
  );
};

export default CohortPortfolio;
