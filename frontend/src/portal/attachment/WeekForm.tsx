// Writes one week of the logbook, or corrects it.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { LogbookWeek } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { attachmentId: string; week: LogbookWeek; onSaved: (message: string) => void; onCancel: () => void };

const WeekForm = ({ attachmentId, week, onSaved, onCancel }: Props) => {
  const [days, setDays] = useState(String(week.entry?.days ?? 5));
  const [work, setWork] = useState(week.entry?.work ?? "");
  const [learned, setLearned] = useState(week.entry?.learned ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      onSaved((await api<{ message: string }>(`/attachments/${attachmentId}/weeks/${week.week}`, { method: "PUT", body: { days: Number(days), work, learned } })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the week."));
      setSaving(false);
    }
  };

  return (
    <form className="logbook__form" onSubmit={handleSubmit}>
      <label className="portal-field logbook__days">Days worked<input type="number" min={0} max={7} value={days} onChange={(e) => setDays(e.target.value)} required /></label>
      <label className="portal-field">Work done<textarea rows={4} value={work} onChange={(e) => setWork(e.target.value)} maxLength={1500} required /></label>
      <label className="portal-field">What was learned, and any problems (optional)<textarea rows={3} value={learned} onChange={(e) => setLearned(e.target.value)} maxLength={1500} /></label>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save week"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default WeekForm;
