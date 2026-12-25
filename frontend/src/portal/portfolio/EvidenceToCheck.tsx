// What is waiting for the person logged in: evidence to check, and cohorts they verify.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { EvidenceTodo } from "../../api/types";
import { errorText } from "../../utils/errors";

const EvidenceToCheck = () => {
  const [data, setData] = useState<EvidenceTodo | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<EvidenceTodo>("/portfolio/todo")
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the evidence.")));
  }, []);

  return (
    <div>
      <div className="portal-heading">
        <h2>Evidence to Check</h2>
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !data ? (
        <p className="portal-muted">Loading evidence…</p>
      ) : (
        <>
          {data.rows.length === 0 ? (
            <p className="portal-muted">Nothing is waiting. Evidence appears here once trainees upload it.</p>
          ) : (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead><tr><th>Cohort</th><th>Unit</th><th>Files to check</th><th>Sent back by the verifier</th><th>Open</th></tr></thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.cohortId + row.unitId}>
                      <td>{row.cohortName}</td>
                      <td>{row.unitName}<br /><small className="portal-muted">{row.unitCode}</small></td>
                      <td>{row.waiting}</td>
                      <td>{row.action}</td>
                      <td><Link to={`/portal/cohorts/${row.cohortId}/units/${row.unitId}/evidence`}>Check evidence</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.verifying.length > 0 && (
            <>
              <div className="portal-heading portal-heading--section"><h3>Cohorts you verify</h3></div>
              <div className="portal-table-wrap">
                <table className="portal-table">
                  <thead><tr><th>Cohort</th><th>In the sample, to look at</th><th>Sent back, not signed off</th><th>Open</th></tr></thead>
                  <tbody>
                    {data.verifying.map((row) => (
                      <tr key={row.cohortId}>
                        <td>{row.cohortName}</td>
                        <td>{row.picked}</td>
                        <td>{row.action}</td>
                        <td><Link to={`/portal/cohorts/${row.cohortId}/portfolio`}>Open the cohort's evidence</Link></td>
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

export default EvidenceToCheck;
