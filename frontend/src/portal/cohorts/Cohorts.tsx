// Cohorts: the trainees who joined one programme in one intake. Admins add them; staff can look.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { Cohort, Programme, Trainer } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import { moduleName } from "../programmes/programmeOptions";
import CohortForm from "./CohortForm";
import { intakeName } from "./cohortOptions";

const Cohorts = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [programmeFilter, setProgrammeFilter] = useState("");
  const [showFinished, setShowFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    Promise.all([api<{ cohorts: Cohort[] }>("/cohorts"), api<{ programmes: Programme[] }>("/programmes")])
      .then(([cohortData, programmeData]) => {
        setCohorts(cohortData.cohorts);
        setProgrammes(programmeData.programmes);
      })
      .catch((err) => setError(errorText(err, "Could not load the cohorts.")))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    api<{ trainers: Trainer[] }>("/cohorts/trainers")
      .then((data) => setTrainers(data.trainers))
      .catch((err) => setError(errorText(err, "Could not load the list of staff.")));
  }, [isAdmin]);

  const handleSaved = (savedMessage: string) => {
    setFormOpen(false);
    setMessage(savedMessage);
    api<{ cohorts: Cohort[] }>("/cohorts")
      .then((data) => setCohorts(data.cohorts))
      .catch((err) => setError(errorText(err, "Could not load the cohorts.")));
  };

  const offered = programmes.filter((p) => p.isActive);
  const shown = cohorts.filter(
    (c) => (showFinished || c.isActive) && (!programmeFilter || c.programmeId === programmeFilter),
  );

  return (
    <div>
      <div className="portal-heading">
        <h2>Cohorts</h2>
        {isAdmin && !formOpen && offered.length > 0 && (
          <button type="button" className="portal-button" onClick={() => { setFormOpen(true); setMessage(""); }}>
            Add cohort
          </button>
        )}
      </div>
      <p className="portal-muted">
        A cohort is the group that joined one programme in one intake. Open it to see who trains each unit.
      </p>

      {formOpen && (
        <CohortForm programmes={offered} trainers={trainers} onSaved={handleSaved} onCancel={() => setFormOpen(false)} />
      )}

      {cohorts.length > 0 && (
        <div className="portal-toolbar">
          <select value={programmeFilter} onChange={(e) => setProgrammeFilter(e.target.value)} aria-label="Filter by programme">
            <option value="">All programmes</option>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select value={showFinished ? "all" : "running"} onChange={(e) => setShowFinished(e.target.value === "all")} aria-label="Running or all cohorts">
            <option value="running">Running now</option>
            <option value="all">Include finished</option>
          </select>
        </div>
      )}

      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {loading ? (
        <p className="portal-muted">Loading cohorts…</p>
      ) : error ? null : isAdmin && offered.length === 0 ? (
        <p className="portal-notice">
          Start by <Link to="/portal/programmes">adding a programme</Link>. Every cohort belongs to one.
        </p>
      ) : shown.length === 0 ? (
        <p className="portal-muted">{cohorts.length > 0 ? "No cohorts match." : "No cohorts yet."}</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Cohort</th>
                <th>Programme</th>
                <th>Intake</th>
                <th>Now in</th>
                <th>Year</th>
                <th>Coordinator</th>
                <th>Trainees</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link to={`/portal/cohorts/${c.id}`}>{c.name}</Link>{" "}
                    {!c.isActive && <span className="portal-status">Finished</span>}
                  </td>
                  <td>{c.programmeName}</td>
                  <td>{intakeName(c.intakeMonth, c.intakeYear)}</td>
                  <td>{moduleName(c.modules, c.currentModule)}</td>
                  <td>{c.yearOfStudy}</td>
                  <td>{c.coordinatorName ?? <span className="portal-muted">Nobody yet</span>}</td>
                  <td><Link to={`/portal/trainees?cohortId=${c.id}`}>{c.traineeCount}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Cohorts;
