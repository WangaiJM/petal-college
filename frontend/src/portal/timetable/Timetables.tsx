// The running cohorts, to open one's timetable. Admins also see every clash in the college.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { Cohort, TimetableClash } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import ClashList from "./ClashList";

const Timetables = () => {
  const isAdmin = useAuth().user?.role === "admin";
  const [cohorts, setCohorts] = useState<Cohort[] | null>(null);
  const [clashes, setClashes] = useState<TimetableClash[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ cohorts: Cohort[] }>("/cohorts")
      .then((data) => setCohorts(data.cohorts.filter((c) => c.isActive)))
      .catch((err) => setError(errorText(err, "Could not load the cohorts.")));
    if (!isAdmin) return;
    api<{ clashes: TimetableClash[] }>("/timetable/clashes")
      .then((data) => setClashes(data.clashes))
      .catch((err) => setError(errorText(err, "Could not check for clashes.")));
  }, [isAdmin]);

  return (
    <div>
      <div className="portal-heading">
        <h2>Timetables</h2>
        {isAdmin && <Link className="portal-button portal-button--light" to="/portal/timetable-settings">Periods and rooms</Link>}
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <ClashList clashes={clashes} />
      {!cohorts ? (
        !error && <p className="portal-muted">Loading cohorts…</p>
      ) : cohorts.length === 0 ? (
        <p className="portal-muted">There are no running cohorts yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Cohort</th>
                <th>Programme</th>
                <th>Trainees</th>
              </tr>
            </thead>
            <tbody>
              {cohorts.map((c) => (
                <tr key={c.id}>
                  <td><Link to={`/portal/cohorts/${c.id}/timetable`}>{c.name}</Link></td>
                  <td>{c.programmeName}</td>
                  <td>{c.traineeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Timetables;
