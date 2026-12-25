// Moves a cohort to its next module, after saying who takes outstanding units with them.
import { useState } from "react";
import { api } from "../../api/client";
import type { CohortProgressionData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { yearsOfStudy } from "../cohorts/cohortOptions";
import { moduleName } from "../programmes/programmeOptions";
import { dueBy, people } from "./progressionOptions";

type Props = { data: CohortProgressionData; onDone: (message: string) => void };

const MovePanel = ({ data, onDone }: Props) => {
  const [yearOfStudy, setYearOfStudy] = useState(data.yearOfStudy);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const next = moduleName(data.modules, data.currentModule + 1);
  const active = data.trainees.filter((t) => t.status === "active");
  const deferred = data.trainees.filter((t) => t.status === "deferred").length;
  const due = active.map((t) => dueBy(t, data.currentModule)).filter((units) => units.length > 0);
  const waiting = due.filter((units) => units.some((u) => u.waiting)).length;

  const move = async () => {
    const carrying = due.length > 0 ? ` ${people(due.length)} will take outstanding units with them.` : "";
    if (!window.confirm(`Move ${data.cohortName} to ${next}, year ${yearOfStudy}?${carrying}`)) return;
    setSaving(true);
    setError("");
    try {
      const body = { fromModule: data.currentModule, yearOfStudy };
      const result = await api<{ message: string }>(`/progression/cohorts/${data.cohortId}/move`, { method: "POST", body });
      onDone(result.message);
    } catch (err) {
      setError(errorText(err, "Could not move the cohort."));
      setSaving(false);
    }
  };

  return (
    <section className="portal-card">
      <h3>Next: {next}</h3>
      <p>
        {people(active.length)} will move.{" "}
        {due.length === 0
          ? "Nobody has outstanding units."
          : `${due.length} of them ${due.length === 1 ? "has" : "have"} outstanding units, listed below. Those units stay on their list and can still be marked and reassessed.`}
      </p>
      {waiting > 0 && (
        <p className="portal-notice">{people(waiting)} {waiting === 1 ? "has" : "have"} marks that are not released yet, so they count as outstanding. You may want to release them first.</p>
      )}
      {deferred > 0 && (
        <p className="portal-notice">{people(deferred)} {deferred === 1 ? "is" : "are"} deferred. A deferred trainee who comes back can be put in a later cohort on her own page.</p>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="cdacc-actions">
        <label>
          Year of study{" "}
          <select value={yearOfStudy} onChange={(e) => setYearOfStudy(Number(e.target.value))}>
            {yearsOfStudy.filter((y) => y === data.yearOfStudy || y === data.yearOfStudy + 1).map((y) => <option key={y} value={y}>Year {y}</option>)}
          </select>
        </label>
        <button type="button" className="portal-button" disabled={saving} onClick={move}>
          {saving ? "Moving…" : `Move to module ${data.currentModule + 1}`}
        </button>
      </div>
    </section>
  );
};

export default MovePanel;
