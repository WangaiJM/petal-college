// One cohort: its details, and who trains each unit. Admins set trainers here.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../api/client";
import type { Cohort, CohortUnit, Trainer } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import { seesCohortResults } from "../assessment/assessmentOptions";
import { managesAttachments } from "../attachment/attachmentOptions";
import { seesCohortEvidence } from "../portfolio/portfolioOptions";
import { kindName, moduleName } from "../programmes/programmeOptions";
import CohortForm from "./CohortForm";
import TrainerSelect from "./TrainerSelect";
import { intakeName } from "./cohortOptions";

type CohortData = { cohort: Cohort; units: CohortUnit[] };

const CohortPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [data, setData] = useState<CohortData | null>(null);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<CohortData>(`/cohorts/${id}`)
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the cohort.")));
  }, [id]);

  useEffect(() => {
    if (!isAdmin) return;
    api<{ trainers: Trainer[] }>("/cohorts/trainers")
      .then((result) => setTrainers(result.trainers))
      .catch((err) => setError(errorText(err, "Could not load the list of staff.")));
  }, [isAdmin]);

  const reload = async () => setData(await api<CohortData>(`/cohorts/${id}`));

  const handleSaved = (savedMessage: string) => {
    setFormOpen(false);
    setMessage(savedMessage);
    reload().catch((err) => setError(errorText(err, "Could not load the cohort.")));
  };

  // Saved as soon as it is picked.
  const setTrainer = async (unitId: string, trainerId: string) => {
    setMessage("");
    setError("");
    setSaving(true);
    try {
      const result = await api<{ message: string }>(`/cohorts/${id}/trainers`, { method: "PUT", body: { unitId, trainerId } });
      await reload();
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not save the trainer."));
    } finally {
      setSaving(false);
    }
  };

  const deleteCohort = async () => {
    if (!window.confirm(`Delete the cohort ${data?.cohort.name}? This cannot be undone.`)) return;
    setMessage("");
    setError("");
    try {
      await api(`/cohorts/${id}`, { method: "DELETE" });
      navigate("/portal/cohorts");
    } catch (err) {
      setError(errorText(err, "Could not delete the cohort."));
    }
  };

  const back = <p><Link to="/portal/cohorts">← All cohorts</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading cohort…</p>}
      </div>
    );
  }

  const { cohort, units } = data;
  const seesResults = seesCohortResults(user, cohort.coordinatorId);
  const seesEvidence = seesCohortEvidence(user, cohort);

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>
          {cohort.name} {!cohort.isActive && <span className="portal-status">Finished</span>}
        </h2>
        {isAdmin && !formOpen && (
          <button type="button" className="portal-button" onClick={() => { setFormOpen(true); setMessage(""); setError(""); }}>
            Edit cohort
          </button>
        )}
      </div>
      <p>
        <Link to={`/portal/programmes/${cohort.programmeId}`}>{cohort.programmeName}</Link>
        {" · "}
        <Link to={`/portal/trainees?cohortId=${cohort.id}`}>
          {cohort.traineeCount} active {cohort.traineeCount === 1 ? "trainee" : "trainees"}
        </Link>
        {" · "}<Link to={`/portal/cohorts/${cohort.id}/timetable`}>Timetable</Link>
        {seesResults && <>{" · "}<Link to={`/portal/cohorts/${cohort.id}/attendance`}>Attendance</Link></>}
        {seesResults && <>{" · "}<Link to={`/portal/cohorts/${cohort.id}/results`}>Results</Link></>}
        {seesEvidence && <>{" · "}<Link to={`/portal/cohorts/${cohort.id}/portfolio`}>Evidence</Link></>}
        {(seesResults || managesAttachments(user)) && <>{" · "}<Link to={`/portal/cohorts/${cohort.id}/attachments`}>Attachments</Link></>}
        {seesResults && <>{" · "}<Link to={`/portal/cohorts/${cohort.id}/cdacc`}>CDACC</Link></>}
        {seesResults && <>{" · "}<Link to={`/portal/cohorts/${cohort.id}/progression`}>Progression</Link></>}
      </p>
      <p className="portal-muted">
        {intakeName(cohort.intakeMonth, cohort.intakeYear)} intake · Now in {moduleName(cohort.modules, cohort.currentModule)} ·
        Year {cohort.yearOfStudy} · Coordinator: {cohort.coordinatorName ?? "nobody yet"} ·
        Internal verifier: {cohort.verifierName ?? "nobody yet"}
      </p>

      {formOpen && <CohortForm cohort={cohort} trainers={trainers} onSaved={handleSaved} onCancel={() => setFormOpen(false)} />}

      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {units.length === 0 && (
        <p className="portal-notice">
          This programme has no units yet.
          {isAdmin && <> <Link to={`/portal/programmes/${cohort.programmeId}`}>Add its units</Link>, then pick trainers here.</>}
        </p>
      )}

      {cohort.modules.map((_, index) => {
        const inModule = units.filter((unit) => unit.moduleNumber === index + 1);
        if (inModule.length === 0) return null;
        return (
          <section key={index}>
            <div className="portal-heading portal-heading--section">
              <h3>
                {moduleName(cohort.modules, index + 1)}{" "}
                {cohort.currentModule === index + 1 && <span className="portal-badge">Now</span>}
              </h3>
            </div>
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Unit</th>
                    <th>Type</th>
                    <th>Trainer</th>
                    <th>Marks</th>
                    <th>Evidence</th>
                    <th>Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {inModule.map((unit) => (
                    <tr key={unit.id}>
                      <td>
                        {unit.name}
                        <br />
                        <small className="portal-muted">{unit.code}</small>
                      </td>
                      <td>{kindName(unit.kind)}</td>
                      <td>
                        {isAdmin ? (
                          <TrainerSelect
                            trainers={trainers}
                            value={unit.trainerId ?? ""}
                            currentName={unit.trainerName}
                            label={`Trainer for ${unit.name}`}
                            disabled={saving}
                            onChange={(trainerId) => setTrainer(unit.id, trainerId)}
                          />
                        ) : (
                          unit.trainerName ?? <span className="portal-muted">Nobody yet</span>
                        )}
                      </td>
                      <td>
                        {(seesResults || unit.trainerId === user?.id) && (
                          <Link to={`/portal/cohorts/${cohort.id}/units/${unit.id}/marks`}>Marks</Link>
                        )}
                      </td>
                      <td>
                        {(seesEvidence || unit.trainerId === user?.id) && (
                          <Link to={`/portal/cohorts/${cohort.id}/units/${unit.id}/evidence`}>Evidence</Link>
                        )}
                      </td>
                      <td>
                        {(seesResults || unit.trainerId === user?.id) && (
                          <Link to={`/portal/cohorts/${cohort.id}/units/${unit.id}/attendance`}>Attendance</Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {isAdmin && (
        <p className="portal-page-end">
          <button type="button" className="portal-button portal-button--light" onClick={deleteCohort}>Delete this cohort</button>
        </p>
      )}
    </div>
  );
};

export default CohortPage;
