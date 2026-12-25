// Admin: where every running cohort stands, and everyone who has completed.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { ProgressionCohort } from "../../api/types";
import { errorText } from "../../utils/errors";
import { moduleName } from "../programmes/programmeOptions";
import CompletedList from "./CompletedList";

const Progression = () => {
  const [view, setView] = useState<"cohorts" | "completed">("cohorts");
  const [cohorts, setCohorts] = useState<ProgressionCohort[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ cohorts: ProgressionCohort[] }>("/progression")
      .then((data) => setCohorts(data.cohorts))
      .catch((err) => setError(errorText(err, "Could not load the cohorts.")));
  }, []);

  return (
    <div>
      <div className="portal-heading">
        <h2>Progression</h2>
      </div>
      <div className="filter-pills">
        <button type="button" className={view === "cohorts" ? "is-active" : undefined} aria-pressed={view === "cohorts"} onClick={() => setView("cohorts")}>Running cohorts</button>
        <button type="button" className={view === "completed" ? "is-active" : undefined} aria-pressed={view === "completed"} onClick={() => setView("completed")}>Completed trainees</button>
      </div>
      {view === "completed" ? (
        <CompletedList />
      ) : error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !cohorts ? (
        <p className="portal-muted">Loading cohorts…</p>
      ) : cohorts.length === 0 ? (
        <p className="portal-muted">There are no running cohorts.</p>
      ) : (
        <>
          <p className="portal-muted">Open a cohort to move it to its next module, or to mark trainees as completed.</p>
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead><tr><th>Cohort</th><th>Now in</th><th>Active trainees</th><th>With outstanding units</th><th>Ready to complete</th></tr></thead>
              <tbody>
                {cohorts.map((c) => (
                  <tr key={c.id}>
                    <td><Link to={`/portal/cohorts/${c.id}/progression`}>{c.name}</Link><br /><small className="portal-muted">{c.programmeName}</small></td>
                    <td>{moduleName(c.modules, c.currentModule)}<br /><small className="portal-muted">{c.currentModule} of {c.modules.length} · Year {c.yearOfStudy}</small></td>
                    <td>{c.active}</td>
                    <td>{c.behind}</td>
                    <td>{c.ready > 0 ? <strong>{c.ready}</strong> : 0}</td>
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

export default Progression;
