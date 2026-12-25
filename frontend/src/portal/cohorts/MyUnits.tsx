// The units the logged-in trainer teaches, in cohorts still running.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { MyUnit } from "../../api/types";
import { errorText } from "../../utils/errors";
import { kindName } from "../programmes/programmeOptions";

const MyUnits = () => {
  const [units, setUnits] = useState<MyUnit[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ units: MyUnit[] }>("/cohorts/my-units")
      .then((data) => setUnits(data.units))
      .catch((err) => setError(errorText(err, "Could not load your units.")));
  }, []);

  return (
    <div>
      <div className="portal-heading">
        <h2>My Units</h2>
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !units ? (
        <p className="portal-muted">Loading your units…</p>
      ) : units.length === 0 ? (
        <p className="portal-muted">You have no units yet. The office sets who trains each unit.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Unit</th>
                <th>Cohort</th>
                <th>Module</th>
                <th>Type</th>
                <th>Hours</th>
                <th>Marks</th>
                <th>Evidence</th>
                <th>Attendance</th>
              </tr>
            </thead>
            <tbody>
              {units.map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.unit.name}
                    <br />
                    <small className="portal-muted">{row.unit.code}</small>
                  </td>
                  <td>
                    <Link to={`/portal/cohorts/${row.cohortId}`}>{row.cohortName}</Link>
                    <br />
                    <small className="portal-muted">{row.programmeName}</small>
                  </td>
                  <td>
                    {row.unit.moduleNumber}{" "}
                    {row.unit.moduleNumber === row.currentModule && <span className="portal-badge">Now</span>}
                  </td>
                  <td>{kindName(row.unit.kind)}</td>
                  <td>{row.unit.hours}</td>
                  <td><Link to={`/portal/cohorts/${row.cohortId}/units/${row.unit.id}/marks`}>Enter marks</Link></td>
                  <td><Link to={`/portal/cohorts/${row.cohortId}/units/${row.unit.id}/evidence`}>Check evidence</Link></td>
                  <td><Link to={`/portal/cohorts/${row.cohortId}/units/${row.unit.id}/attendance`}>Attendance</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default MyUnits;
