// The share of a trainee's fees that a bursary or sponsor covers.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { FeeTrainee } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { trainee: FeeTrainee; onSaved: (message: string) => void; onCancel: () => void };

const AidForm = ({ trainee, onSaved, onCancel }: Props) => {
  const [aidPercent, setAidPercent] = useState(String(trainee.aidPercent));
  const [aidName, setAidName] = useState(trainee.aidName ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      onSaved((await api<{ message: string }>(`/fees/trainees/${trainee.id}/aid`, { method: "PUT", body: { aidPercent: Number(aidPercent), aidName } })).message);
    } catch (err) {
      setError(errorText(err, "Could not save it."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-form portal-form--grid" onSubmit={handleSubmit}>
      <label className="portal-field">
        Share covered (%)
        <input type="number" min={0} max={100} step="any" value={aidPercent} onChange={(e) => setAidPercent(e.target.value)} required />
      </label>
      <label className="portal-field">
        Name of the bursary or sponsor
        <input value={aidName} onChange={(e) => setAidName(e.target.value)} placeholder="e.g. County bursary" maxLength={80} />
      </label>
      <p className="portal-muted portal-form__note">
        This share is taken off her invoices, so don't also record it as a payment. If someone pays a fixed amount for her, leave this at 0 and record a payment instead.
      </p>
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save share"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default AidForm;
