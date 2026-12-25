// Admin: how long an attachment lasts, and what its result is made from.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { AttachmentSettingsData, MarkedBy } from "../../api/types";
import { errorText } from "../../utils/errors";
import { markedByNames } from "./attachmentOptions";

type Edit = { id?: string; name: string; by: MarkedBy; outOf: string };

const AttachmentSettings = () => {
  const [loaded, setLoaded] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [form, setForm] = useState({ weeks: "", visits: "", passMark: "" });
  const [criteria, setCriteria] = useState<Edit[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const show = ({ settings, confirmed: saved }: AttachmentSettingsData) => {
    setForm({ weeks: String(settings.weeks), visits: String(settings.visits), passMark: String(settings.passMark) });
    setCriteria(settings.criteria.map((c) => ({ ...c, outOf: String(c.outOf) })));
    setConfirmed(saved);
    setLoaded(true);
  };

  useEffect(() => {
    api<AttachmentSettingsData>("/attachments/settings").then(show).catch((err) => setError(errorText(err, "Could not load the settings.")));
  }, []);

  const change = (index: number, changes: Partial<Edit>) => setCriteria(criteria.map((c, i) => (i === index ? { ...c, ...changes } : c)));
  const total = criteria.reduce((sum, c) => sum + (Number(c.outOf) || 0), 0);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const body = { weeks: Number(form.weeks), visits: Number(form.visits), passMark: Number(form.passMark), criteria: criteria.map((c) => ({ ...c, outOf: Number(c.outOf) })) };
      const result = await api<{ message: string }>("/attachments/settings", { method: "PUT", body });
      show(await api<AttachmentSettingsData>("/attachments/settings")); // new criteria have ids now
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not save the settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="portal-heading"><h2>Attachment Settings</h2></div>
      {!loaded && !error && <p className="portal-muted">Loading settings…</p>}
      {loaded && !confirmed && (
        <p className="portal-notice">
          <strong>These are placeholders, not confirmed CDACC rules.</strong> Check them against the college's own assessment form, then
          save. Results can't be released until you do.
        </p>
      )}
      {loaded && (
        <form className="portal-card portal-form portal-form--wide" onSubmit={handleSubmit}>
          <label className="portal-field">
            Usual length (weeks)
            <input type="number" min={1} max={104} value={form.weeks} onChange={(e) => setForm({ ...form, weeks: e.target.value })} required />
          </label>
          <label className="portal-field">
            Visits or calls for each trainee
            <input type="number" min={0} max={20} value={form.visits} onChange={(e) => setForm({ ...form, visits: e.target.value })} required />
          </label>
          <label className="portal-field">
            Pass mark (%)
            <input type="number" min={1} max={100} step="any" value={form.passMark} onChange={(e) => setForm({ ...form, passMark: e.target.value })} required />
          </label>
          <p className="portal-muted portal-form__note">The length only suggests a last day, and the number of visits only reminds. Neither blocks anything.</p>

          <h3>What is marked</h3>
          {criteria.map((c, index) => (
            <div key={c.id ?? `new-${index}`} className="item-row item-row--criterion">
              <label className="portal-field">Name<input value={c.name} onChange={(e) => change(index, { name: e.target.value })} maxLength={120} required /></label>
              <label className="portal-field">
                Marked by
                <select value={c.by} onChange={(e) => change(index, { by: e.target.value as MarkedBy })}>
                  <option value="host">{markedByNames.host}</option>
                  <option value="college">{markedByNames.college}</option>
                </select>
              </label>
              <label className="portal-field">Out of<input type="number" min={1} max={1000} step="any" value={c.outOf} onChange={(e) => change(index, { outOf: e.target.value })} required /></label>
              {criteria.length > 1 && <button type="button" className="link-button" onClick={() => setCriteria(criteria.filter((_, i) => i !== index))}>Remove</button>}
            </div>
          ))}
          <p className="portal-form__note">
            <button type="button" className="portal-button portal-button--light" onClick={() => setCriteria([...criteria, { name: "", by: "college", outOf: "10" }])}>Add a criterion</button>
          </p>
          <p>Total: <strong>{total}</strong>. The result is the marks as a percentage of this.</p>
          <p className="portal-muted portal-form__note">
            The host's supervisor has no login: the assessor types in their marks from the paper form. Results already released don't change.
          </p>
          <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
        </form>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
    </div>
  );
};

export default AttachmentSettings;
