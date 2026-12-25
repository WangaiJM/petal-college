// The college's visits and calls while a trainee is on attachment. Only staff read the reports.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Attachment, AttachmentVisit } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { count, visitNames } from "./attachmentOptions";

type Props = { attachment: Attachment; today: string; visitsNeeded: number; canEdit: boolean; onChange: (message: string) => void };

const Visits = ({ attachment, today, visitsNeeded, canEdit, onChange }: Props) => {
  const latest = attachment.endDate < today ? attachment.endDate : today;
  const blank = { id: "", date: latest < attachment.startDate ? attachment.startDate : latest, kind: "visit" as AttachmentVisit["kind"], report: "" };
  const [form, setForm] = useState<typeof blank | null>(null); // open when set; no id for a new one
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const { id, ...body } = form;
    setSaving(true);
    setError("");
    try {
      const data = await api<{ message: string }>(`/attachments/${attachment.id}/visits${id && `/${id}`}`, { method: id ? "PATCH" : "POST", body });
      setForm(null);
      onChange(data.message);
    } catch (err) {
      setError(errorText(err, "Could not save the visit."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (visit: AttachmentVisit) => {
    if (!window.confirm(`Delete the ${visitNames[visit.kind].toLowerCase()} of ${formatDate(visit.date)}${visit.report ? " and its report" : ""}?`)) return;
    setError("");
    try {
      onChange((await api<{ message: string }>(`/attachments/${attachment.id}/visits/${visit.id}`, { method: "DELETE" })).message);
    } catch (err) {
      setError(errorText(err, "Could not delete the visit."));
    }
  };

  return (
    <section className="portal-card">
      <div className="portal-heading">
        <h3>Visits and calls</h3>
        {canEdit && !form && <button type="button" className="portal-button portal-button--light" onClick={() => { setForm(blank); setError(""); }}>Add a visit</button>}
      </div>
      <p className="portal-muted">{attachment.visitsMade} made{visitsNeeded > 0 && `, of ${count(visitsNeeded, "visit")} expected`}. Only staff read the reports.</p>
      {form && (
        <form onSubmit={handleSubmit}>
          <div className="portal-form--grid">
            <label className="portal-field">Day<input type="date" value={form.date} min={attachment.startDate} max={attachment.endDate} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></label>
            <label className="portal-field">
              How
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as AttachmentVisit["kind"] })}>
                <option value="visit">{visitNames.visit}</option>
                <option value="call">{visitNames.call}</option>
              </select>
            </label>
          </div>
          <label className="portal-field">Report (leave empty for a visit still to come)<textarea rows={4} value={form.report} onChange={(e) => setForm({ ...form, report: e.target.value })} maxLength={2000} /></label>
          <div className="portal-form__actions">
            <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save visit"}</button>
            <button className="portal-button portal-button--light" type="button" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {attachment.visits.length > 0 && (
        <ul className="fee-list">
          {attachment.visits.map((v) => (
            <li key={v.id}>
              <strong>{formatDate(v.date)}</strong> · {visitNames[v.kind]}{v.visitorName && ` · ${v.visitorName}`}{" "}
              {!v.made && <span className={`portal-status portal-status--${v.date > today ? "queued" : "scheduled"}`}>{v.date > today ? "Planned" : "No report yet"}</span>}
              {v.report && <p className="logbook__text">{v.report}</p>}
              {canEdit && (
                <span className="event-item__actions">
                  <button type="button" className="link-button" onClick={() => setForm({ id: v.id, date: v.date, kind: v.kind, report: v.report ?? "" })}>{v.made ? "Edit" : "Write the report"}</button>
                  <button type="button" className="link-button" onClick={() => remove(v)}>Delete</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default Visits;
