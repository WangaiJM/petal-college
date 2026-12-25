// Admin: every unit with marks the trainees can't see yet.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { WaitingUnit } from "../../api/types";
import { errorText } from "../../utils/errors";

const ResultsToRelease = () => {
  const [data, setData] = useState<{ rulesConfirmed: boolean; rows: WaitingUnit[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ rulesConfirmed: boolean; rows: WaitingUnit[] }>("/assessment/waiting")
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the results.")));
  }, []);

  return (
    <div>
      <div className="portal-heading">
        <h2>Results to Release</h2>
      </div>
      {data && !data.rulesConfirmed && (
        <p className="portal-notice">
          <Link to="/portal/assessment-rules">Check and save the assessment rules</Link> before releasing any results. The pass
          mark is still a placeholder.
        </p>
      )}
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !data ? (
        <p className="portal-muted">Loading results…</p>
      ) : data.rows.length === 0 ? (
        <p className="portal-muted">Nothing is waiting. Marks appear here once a trainer enters them.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Cohort</th><th>Unit</th><th>Ready</th><th>Marks missing</th><th>Open</th></tr></thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.cohortId + row.unitId}>
                  <td>{row.cohortName}</td>
                  <td>{row.unitName}<br /><small className="portal-muted">{row.unitCode}</small></td>
                  <td>{row.ready}</td>
                  <td>{row.incomplete}</td>
                  <td><Link to={`/portal/cohorts/${row.cohortId}/units/${row.unitId}/marks`}>Check marks</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ResultsToRelease;
