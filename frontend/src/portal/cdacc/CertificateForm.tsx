// Records a certificate the college received for a trainee, and who collected it.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Certificate } from "../../api/types";
import { toDateInput } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { certificateKinds } from "./cdaccOptions";

type Props = {
  traineeId: string;
  course: string; // her programme, to start a new one with
  certificate?: Certificate; // left out for a new one
  onSaved: (message: string) => void;
  onCancel: () => void;
};

const CertificateForm = ({ traineeId, course, certificate, onSaved, onCancel }: Props) => {
  const today = toDateInput(new Date().toISOString());
  const [form, setForm] = useState({
    kind: certificate?.kind ?? "full",
    course: certificate?.course ?? course,
    number: certificate?.number ?? "",
    receivedOn: certificate?.receivedOn ?? today,
    collectedOn: certificate?.collectedOn ?? "",
    collectedBy: certificate?.collectedBy ?? "",
    note: certificate?.note ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });

  const send = async (method: "POST" | "PUT" | "DELETE") => {
    setSaving(true);
    setError("");
    try {
      const path = certificate ? `/cdacc/certificates/${certificate.id}` : `/cdacc/trainees/${traineeId}/certificates`;
      onSaved((await api<{ message: string }>(path, { method, body: method === "DELETE" ? undefined : form })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the certificate."));
      setSaving(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(certificate ? "PUT" : "POST");
  };

  return (
    <form className="portal-form portal-form--grid" onSubmit={handleSubmit}>
      <label className="portal-field">
        Course, as printed
        <input value={form.course} onChange={(e) => set("course", e.target.value)} maxLength={150} required />
      </label>
      <label className="portal-field">
        Covers
        <select value={form.kind} onChange={(e) => set("kind", e.target.value)}>
          {certificateKinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </label>
      <label className="portal-field">
        Certificate number
        <input value={form.number} onChange={(e) => set("number", e.target.value)} maxLength={60} />
      </label>
      <label className="portal-field">
        Received by the college on
        <input type="date" value={form.receivedOn} max={today} onChange={(e) => set("receivedOn", e.target.value)} required />
      </label>
      <label className="portal-field">
        Collected on
        <input type="date" value={form.collectedOn} max={today} onChange={(e) => set("collectedOn", e.target.value)} />
      </label>
      <label className="portal-field">
        Collected by (if not herself)
        <input value={form.collectedBy} onChange={(e) => set("collectedBy", e.target.value)} placeholder="Name" maxLength={100} />
      </label>
      <label className="portal-field">
        Note (staff only)
        <input value={form.note} onChange={(e) => set("note", e.target.value)} maxLength={300} />
      </label>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save certificate"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
        {certificate && (
          <button className="link-button" type="button" disabled={saving} onClick={() => window.confirm("Delete this certificate record? Do this only if it was recorded by mistake.") && send("DELETE")}>
            Delete
          </button>
        )}
      </div>
    </form>
  );
};

export default CertificateForm;
