// A message to an applicant: what is missing, or why she can't be admitted.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { errorText } from "../../utils/errors";

type Props = { path: string; label: string; button: string; start: string; onDone: (message: string) => Promise<void>; onCancel: () => void };

const MessageForm = ({ path, label, button, start, onDone, onCancel }: Props) => {
  const [message, setMessage] = useState(start);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onDone((await api<{ message: string }>(path, { method: "POST", body: { message } })).message);
    } catch (err) {
      setError(errorText(err, "Could not send it."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-form portal-form--wide" onSubmit={handleSubmit}>
      <label className="portal-field">
        {label}
        <textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} required />
      </label>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Sending…" : button}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default MessageForm;
