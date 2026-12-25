// Add or edit a cohort.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Cohort, Programme, Trainer } from "../../api/types";
import { errorText } from "../../utils/errors";
import { moduleName } from "../programmes/programmeOptions";
import TrainerSelect from "./TrainerSelect";
import { intakeMonths, yearsOfStudy } from "./cohortOptions";

type Props = {
  cohort?: Cohort; // left out when adding
  programmes?: Programme[]; // to choose from when adding; a cohort's programme can't change later
  trainers: Trainer[];
  onSaved: (message: string) => void;
  onCancel: () => void;
};

const CohortForm = ({ cohort, programmes = [], trainers, onSaved, onCancel }: Props) => {
  const [programmeId, setProgrammeId] = useState(cohort?.programmeId ?? "");
  const [intakeMonth, setIntakeMonth] = useState(cohort?.intakeMonth ?? 1);
  const [intakeYear, setIntakeYear] = useState(String(cohort?.intakeYear ?? new Date().getFullYear()));
  const [group, setGroup] = useState(cohort?.group ?? "");
  const [currentModule, setCurrentModule] = useState(cohort?.currentModule ?? 1);
  const [yearOfStudy, setYearOfStudy] = useState(cohort?.yearOfStudy ?? 1);
  const [coordinatorId, setCoordinatorId] = useState(cohort?.coordinatorId ?? "");
  const [verifierId, setVerifierId] = useState(cohort?.verifierId ?? "");
  const [isActive, setIsActive] = useState(cohort?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const modules = cohort?.modules ?? programmes.find((p) => p.id === programmeId)?.modules ?? [""];

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = { intakeMonth, intakeYear: Number(intakeYear), group, currentModule, yearOfStudy, coordinatorId, verifierId, isActive };
      const data = cohort
        ? await api<{ message: string }>(`/cohorts/${cohort.id}`, { method: "PATCH", body })
        : await api<{ message: string }>("/cohorts", { method: "POST", body: { ...body, programmeId } });
      onSaved(data.message);
    } catch (err) {
      setError(errorText(err, "Could not save the cohort."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>{cohort ? "Edit cohort" : "New cohort"}</h3>
      {!cohort && (
        <label className="portal-field">
          Programme
          <select value={programmeId} onChange={(e) => { setProgrammeId(e.target.value); setCurrentModule(1); }} required>
            <option value="">Choose…</option>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
      )}
      <label className="portal-field">
        Intake
        <select value={intakeMonth} onChange={(e) => setIntakeMonth(Number(e.target.value))}>
          {intakeMonths.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        Intake year
        <input type="number" min={2015} max={2100} value={intakeYear} onChange={(e) => setIntakeYear(e.target.value)} required />
      </label>
      <label className="portal-field">
        Group (only if the intake is split)
        <input value={group} onChange={(e) => setGroup(e.target.value)} placeholder="e.g. A" maxLength={10} />
      </label>
      <label className="portal-field">
        Module they are in
        <select value={currentModule} onChange={(e) => setCurrentModule(Number(e.target.value))}>
          {modules.map((_, i) => (
            <option key={i} value={i + 1}>{moduleName(modules, i + 1)}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        Year of study
        <select value={yearOfStudy} onChange={(e) => setYearOfStudy(Number(e.target.value))}>
          {yearsOfStudy.map((y) => (
            <option key={y} value={y}>Year {y}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        Coordinator (optional)
        <TrainerSelect trainers={trainers} value={coordinatorId} currentName={cohort?.coordinatorName} onChange={setCoordinatorId} />
      </label>
      <label className="portal-field">
        Internal verifier (optional)
        <TrainerSelect trainers={trainers} value={verifierId} currentName={cohort?.verifierName} onChange={setVerifierId} />
      </label>
      {cohort && (
        <label className="portal-field portal-field--inline portal-form__note">
          <input type="checkbox" checked={!isActive} onChange={(e) => setIsActive(!e.target.checked)} />
          This cohort has finished
        </label>
      )}
      {cohort && (
        <p className="portal-muted portal-form__note">
          To move on to the next module, use the cohort's Progression page: it shows who has units outstanding and can be undone. Change the module here only to correct a mistake.
        </p>
      )}
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>
          {saving ? "Saving…" : cohort ? "Save changes" : "Add cohort"}
        </button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default CohortForm;
