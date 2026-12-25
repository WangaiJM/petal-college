// One cohort's progress: who still has units outstanding, moving to the next module, completing, and
// the history. Admins act; the coordinator and the principal look.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { CohortProgressionData, ProgressionStep } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import { moduleName } from "../programmes/programmeOptions";
import { statusNames } from "../trainees/traineeOptions";
import CompletionPanel from "./CompletionPanel";
import MovePanel from "./MovePanel";
import ProgressionLog from "./ProgressionLog";
import { cohortTranscriptsUrl, dueBy, outstandingReason, transcriptUrl } from "./progressionOptions";

const CohortProgression = () => {
  const { id } = useParams();
  const isAdmin = useAuth().user?.role === "admin";
  const [data, setData] = useState<CohortProgressionData | null>(null);
  const [version, setVersion] = useState(0); // goes up after each step, so the panels start afresh
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<CohortProgressionData>(`/progression/cohorts/${id}`)), [id]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the cohort's progress.")));
  }, [load]);

  const handleDone = async (doneMessage: string) => {
    setError("");
    try {
      await load();
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorText(err, "Saved, but the page could not be reloaded."));
    }
    setMessage(doneMessage);
  };

  const undo = async (run: ProgressionStep) => {
    const what = run.kind === "module"
      ? `Put the cohort back in module ${run.fromModule}?`
      : "Make these trainees active again? The logins that were switched off will work again.";
    if (!window.confirm(what)) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const result = await api<{ message: string }>(`/progression/runs/${run.id}/undo`, { method: "POST" });
      await handleDone(result.message);
    } catch (err) {
      setError(errorText(err, "Could not undo it."));
    } finally {
      setBusy(false);
    }
  };

  const back = <p><Link to={`/portal/cohorts/${id}`}>← {data?.cohortName ?? "Cohort"}</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading progress…</p>}
      </div>
    );
  }

  const isLast = data.currentModule >= data.modules.length;
  const anyReady = data.trainees.some((t) => t.status === "active" && t.complete);
  const anyCompleted = data.trainees.some((t) => t.status === "completed");

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>Progression: {data.cohortName} {!data.isActive && <span className="portal-status">Finished</span>}</h2>
      </div>
      <p className="portal-muted">
        Now in {moduleName(data.modules, data.currentModule)} ({data.currentModule} of {data.modules.length}) · Year {data.yearOfStudy}
        {anyCompleted && <>{" · "}<a href={cohortTranscriptsUrl(data.cohortId)} target="_blank" rel="noreferrer">Transcripts of those who completed (PDF)</a></>}
      </p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {isAdmin && data.isActive && !isLast && data.trainees.length > 0 && <MovePanel key={`move-${version}`} data={data} onDone={handleDone} />}
      {isAdmin && anyReady && <CompletionPanel key={`complete-${version}`} data={data} onDone={handleDone} />}
      {isLast && !anyReady && data.isActive && (
        <p className="portal-notice">This is the last module. A trainee can be marked as completed once the college has found her Competent in every unit.</p>
      )}

      <div className="portal-heading portal-heading--section">
        <h3>Trainees</h3>
      </div>
      {data.trainees.length === 0 ? (
        <p className="portal-muted">This cohort has no trainees yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Trainee</th><th>Outstanding so far</th><th>Later modules</th><th>Transcript</th></tr></thead>
            <tbody>
              {data.trainees.map((t) => {
                const due = dueBy(t, data.currentModule);
                const later = t.outstanding.length - due.length;
                return (
                  <tr key={t.id}>
                    <td>
                      <Link to={`/portal/trainees/${t.id}`}>{t.name}</Link>
                      <br />
                      <small className="portal-muted">{t.admissionNo}{t.status !== "active" && ` · ${statusNames[t.status]}`}</small>
                    </td>
                    <td>
                      {due.length === 0 ? (
                        t.unitCount > 0 ? <span className="portal-status portal-status--live">None</span> : <span className="portal-muted">No units yet</span>
                      ) : (
                        <ul className="progression-units">
                          {due.map((u) => (
                            <li key={u.code}>
                              {u.name} <small className="portal-muted">{u.moduleNumber < data.currentModule && `module ${u.moduleNumber}, `}{outstandingReason(u)}</small>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td>{later > 0 ? `${later} ${later === 1 ? "unit" : "units"}` : "–"}</td>
                    <td><a href={transcriptUrl(t.id)} target="_blank" rel="noreferrer">PDF</a></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ProgressionLog runs={data.runs} busy={busy} onUndo={undo} />
    </div>
  );
};

export default CohortProgression;
