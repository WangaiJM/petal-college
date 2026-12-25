// Admits an applicant: makes her record as a trainee, from what she sent.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { ApplicationDetail } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { application: ApplicationDetail; warnings: string[]; onDone: (message: string) => Promise<void>; onCancel: () => void };

const AdmitForm = ({ application: a, warnings, onDone, onCancel }: Props) => {
  const cohorts = a.cohorts ?? [];
  const [admissionNo, setAdmissionNo] = useState(a.suggestedNumber ?? "");
  const [cohortId, setCohortId] = useState(cohorts.find((c) => c.isHers)?.id ?? "");
  const [reportOn, setReportOn] = useState("");
  const [createLogin, setCreateLogin] = useState(a.hasEmail);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!window.confirm(`Admit ${a.name} as ${admissionNo}?${warnings.length > 0 ? ` Please note: ${warnings.join("; ")}.` : ""}`)) return;
    setSaving(true);
    setError("");
    try {
      await onDone((await api<{ message: string }>(`/applications/${a.id}/admit`, { method: "POST", body: { admissionNo, cohortId, reportOn, createLogin } })).message);
    } catch (err) {
      setError(errorText(err, "Could not admit her."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-form portal-form--grid" onSubmit={handleSubmit}>
      {warnings.length > 0 && <p className="portal-notice portal-form__note">{warnings.join(" · ")}. You can still admit her.</p>}
      <label className="portal-field">
        Admission number
        <input value={admissionNo} onChange={(e) => setAdmissionNo(e.target.value)} maxLength={40} required />
      </label>
      <label className="portal-field">
        Cohort
        <select value={cohortId} onChange={(e) => setCohortId(e.target.value)}>
          <option value="">Not placed yet</option>
          {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="portal-field">
        Report on
        <input type="date" value={reportOn} onChange={(e) => setReportOn(e.target.value)} required />
      </label>
      {a.suggestedNumber && <p className="portal-muted portal-form__note">The number follows the newest trainee's. Change it if that is not right.</p>}
      {a.hasEmail && (
        <label className="portal-field portal-field--inline portal-form__note">
          <input type="checkbox" checked={createLogin} onChange={(e) => setCreateLogin(e.target.checked)} /> Make her portal login too, and email her a link to choose a password
        </label>
      )}
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Admit"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default AdmitForm;
