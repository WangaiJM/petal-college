// Adds or edits one of CDACC's assessment series.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { SeriesInfo } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { series?: SeriesInfo; onSaved: (message: string) => void; onCancel: () => void };

const SeriesForm = ({ series, onSaved, onCancel }: Props) => {
  const [form, setForm] = useState({
    name: series?.name ?? "",
    opens: series?.opens ?? "",
    closes: series?.closes ?? "",
    starts: series?.starts ?? "",
    ends: series?.ends ?? "",
    note: series?.note ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const path = series ? `/cdacc/series/${series.id}` : "/cdacc/series";
      onSaved((await api<{ message: string }>(path, { method: series ? "PUT" : "POST", body: form })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the series."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>{series ? "Edit series" : "New series"}</h3>
      <label className="portal-field">
        Name
        <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="July/August 2027" maxLength={80} required />
      </label>
      <label className="portal-field">
        Last day of registration
        <input type="date" value={form.closes} onChange={(e) => set("closes", e.target.value)} required />
      </label>
      <label className="portal-field">
        Registration opens (optional)
        <input type="date" value={form.opens} onChange={(e) => set("opens", e.target.value)} />
      </label>
      <label className="portal-field">
        Assessment starts (optional)
        <input type="date" value={form.starts} onChange={(e) => set("starts", e.target.value)} />
      </label>
      <label className="portal-field">
        Assessment ends (optional)
        <input type="date" value={form.ends} onChange={(e) => set("ends", e.target.value)} />
      </label>
      <label className="portal-field">
        Note (optional)
        <input value={form.note} onChange={(e) => set("note", e.target.value)} maxLength={500} />
      </label>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save series"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default SeriesForm;
