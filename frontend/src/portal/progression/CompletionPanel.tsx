// Marks trainees as completed. Only those Competent in every unit can be ticked.
import { useState } from "react";
import { api } from "../../api/client";
import type { CohortProgressionData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { people } from "./progressionOptions";

type Props = { data: CohortProgressionData; onDone: (message: string) => void };

const CompletionPanel = ({ data, onDone }: Props) => {
  const ready = data.trainees.filter((t) => t.status === "active" && t.complete);
  const [left, setLeft] = useState<Set<string>>(new Set()); // those unticked
  const [completedOn, setCompletedOn] = useState(data.today);
  const [finish, setFinish] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const picked = ready.filter((t) => !left.has(t.id));
  const staying = data.trainees.filter((t) => t.status === "active" || t.status === "deferred").length - picked.length;
  const canFinish = data.isActive && staying === 0;

  const toggle = (id: string) => {
    const next = new Set(left);
    if (!next.delete(id)) next.add(id);
    setLeft(next);
  };

  const complete = async () => {
    if (!window.confirm(`Mark ${people(picked.length)} as completed? They will no longer be able to log in.`)) return;
    setSaving(true);
    setError("");
    try {
      const body = { traineeIds: picked.map((t) => t.id), completedOn, finishCohort: canFinish && finish };
      const result = await api<{ message: string }>(`/progression/cohorts/${data.cohortId}/complete`, { method: "POST", body });
      onDone(result.message);
    } catch (err) {
      setError(errorText(err, "Could not mark them as completed."));
      setSaving(false);
    }
  };

  return (
    <section className="portal-card">
      <h3>Ready to complete</h3>
      <p>
        The college has found {ready.length === 1 ? "this trainee" : "these trainees"} Competent in every unit. Completing switches off
        their logins, so untick anyone who should still follow her CDACC results in the portal.
        Industrial attachment is shown for information and blocks nothing.
      </p>
      <ul className="progression-picks">
        {ready.map((t) => (
          <li key={t.id}>
            <label>
              <input type="checkbox" checked={!left.has(t.id)} onChange={() => toggle(t.id)} /> {t.name}{" "}
              <small className="portal-muted">{t.admissionNo}{!t.attachmentDone && " · no Competent attachment"}</small>
            </label>
          </li>
        ))}
      </ul>
      {canFinish && (
        <label className="progression-finish">
          <input type="checkbox" checked={finish} onChange={(e) => setFinish(e.target.checked)} /> Nobody else is left, so mark the cohort as finished too
        </label>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="cdacc-actions">
        <label>
          Completed on <input type="date" value={completedOn} max={data.today} onChange={(e) => setCompletedOn(e.target.value)} />
        </label>
        <button type="button" className="portal-button" disabled={saving || picked.length === 0 || !completedOn} onClick={complete}>
          {saving ? "Saving…" : `Mark ${picked.length} as completed`}
        </button>
      </div>
    </section>
  );
};

export default CompletionPanel;
