// Adds or edits an organisation that takes trainees.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { AttachmentHost } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { host?: AttachmentHost; onSaved: (message: string, id: string) => void; onCancel: () => void };

const HostForm = ({ host, onSaved, onCancel }: Props) => {
  const [form, setForm] = useState({
    name: host?.name ?? "",
    town: host?.town ?? "",
    contactName: host?.contactName ?? "",
    phone: host?.phone ?? "",
    email: host?.email ?? "",
    note: host?.note ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const path = host ? `/attachments/hosts/${host.id}` : "/attachments/hosts";
      const data = await api<{ message: string; id?: string }>(path, { method: host ? "PATCH" : "POST", body: form });
      onSaved(data.message, host?.id ?? data.id ?? "");
    } catch (err) {
      setError(errorText(err, "Could not save the organisation."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>{host ? "Edit organisation" : "New host organisation"}</h3>
      <label className="portal-field">Name<input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} required /></label>
      <label className="portal-field">Town or place<input value={form.town} onChange={(e) => set("town", e.target.value)} maxLength={80} required /></label>
      <label className="portal-field">Contact person (optional)<input value={form.contactName} onChange={(e) => set("contactName", e.target.value)} maxLength={80} /></label>
      <label className="portal-field">Phone (optional)<input type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} maxLength={20} /></label>
      <label className="portal-field">Email (optional)<input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></label>
      <label className="portal-field">Note for the office (optional)<input value={form.note} onChange={(e) => set("note", e.target.value)} maxLength={500} /></label>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save organisation"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default HostForm;
