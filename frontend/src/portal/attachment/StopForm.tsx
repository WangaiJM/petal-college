// Ends an attachment before its last day.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Attachment } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { attachment: Attachment; today: string; onSaved: (message: string) => void; onCancel: () => void };

const StopForm = ({ attachment, today, onSaved, onCancel }: Props) => {
  const latest = attachment.endDate < today ? attachment.endDate : today;
  const [stoppedOn, setStoppedOn] = useState(latest);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      onSaved((await api<{ message: string }>(`/attachments/${attachment.id}/stop`, { method: "POST", body: { stoppedOn, reason } })).message);
    } catch (err) {
      setError(errorText(err, "Could not save."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form" onSubmit={handleSubmit}>
      <h3>End this attachment early</h3>
      <p className="portal-muted portal-form__note">It gets no result, and she can be placed somewhere else. Her logbook is kept.</p>
      <label className="portal-field">Her last day there<input type="date" value={stoppedOn} min={attachment.startDate} max={latest} onChange={(e) => setStoppedOn(e.target.value)} required /></label>
      <label className="portal-field">Why (she can see it)<input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} required /></label>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "End it"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default StopForm;
