// A cohort's attendance: every trainee against every unit of a module. Trainers see their own units.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { CohortAttendanceData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import { moduleName } from "../programmes/programmeOptions";
import Percent from "./Percent";

const CohortAttendance = () => {
  const { id } = useParams();
  const [data, setData] = useState<CohortAttendanceData | null>(null);
  const [module, setModule] = useState<number | null>(null); // null until picked: then the cohort's current one
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<CohortAttendanceData>(`/attendance/cohorts/${id}?from=${from}&to=${to}`)
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((err) => setError(errorText(err, "Could not load the attendance.")));
  }, [id, from, to]);

  const back = <p><Link to={`/portal/cohorts/${id}`}>← {data?.cohortName ?? "Cohort"}</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading attendance…</p>}
      </div>
    );
  }

  const shown = module ?? data.currentModule; // 0 is all modules
  const units = data.units.filter((u) => shown === 0 || u.moduleNumber === shown);
  // Those who have moved or left are listed only where they have a figure.
  const trainees = data.trainees.filter((t) => t.inCohort || units.some((u) => t.cells[u.id]));

  const downloadCsv = () => {
    const header = ["Admission no", "Name", ...units.flatMap((u) => [`${u.code} ${u.name} %`, `${u.code} attended`, `${u.code} sessions`])];
    const rows = trainees.map((t) => [
      t.admissionNo,
      t.name,
      ...units.flatMap((u): (string | number | null)[] => {
        const cell = t.cells[u.id];
        return cell ? [cell.percent, cell.present + cell.late, cell.sessions] : ["", "", ""];
      }),
    ]);
    downloadFile(`attendance-${data.cohortName.replace(/\s+/g, "-")}.csv`, [header, ...rows].map((row) => row.map(csvValue).join(",")).join("\r\n"), "text/csv");
  };

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>Attendance: {data.cohortName}</h2>
        {trainees.length > 0 && units.length > 0 && <button type="button" className="portal-button portal-button--light" onClick={downloadCsv}>Download CSV</button>}
      </div>
      <div className="portal-toolbar">
        <select aria-label="Module" value={shown} onChange={(e) => setModule(Number(e.target.value))}>
          {data.modules.map((_, i) => <option key={i} value={i + 1}>{moduleName(data.modules, i + 1)}</option>)}
          <option value={0}>All modules</option>
        </select>
        <label className="fee-filter">From <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="fee-filter">To <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <p className="portal-muted">
        The sessions she attended, out of those with a register that names her. Late counts as attended; excused does not. Below {data.minPercent}% is red.
      </p>

      {units.length === 0 ? (
        <p className="portal-muted">There are no units to show in this module.</p>
      ) : trainees.length === 0 ? (
        <p className="portal-muted">This cohort has no trainees yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table competency-grid">
            <thead>
              <tr>
                <th>Trainee</th>
                {units.map((u) => (
                  <th key={u.id}>
                    <Link to={`/portal/cohorts/${id}/units/${u.id}/attendance`}>{u.name}</Link>
                    <br />
                    <small>{u.sessions} {u.sessions === 1 ? "session" : "sessions"}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trainees.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link to={`/portal/trainees/${t.id}`}>{t.name}</Link>
                    <br />
                    <small className="portal-muted">{t.admissionNo}{!t.inCohort && " · not active in this cohort"}</small>
                  </td>
                  {units.map((u) => <td key={u.id}><Percent tally={t.cells[u.id]} minPercent={data.minPercent} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CohortAttendance;
