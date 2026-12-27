// Records what a graduate does now. It starts from what she said last, as that often still holds.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { GraduateData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { isBusy, situationNames, situations } from "./graduateOptions";

type Props = { data: GraduateData; onSaved: (message: string) => void };

const FollowUpForm = ({ data, onSaved }: Props) => {
  const last = data.graduate.latest;
  const [form, setForm] = useState({ date: data.today, situation: "", place: last?.place ?? "", work: last?.work ?? "", related: last?.related ?? "", note: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      onSaved((await api<{ message: string }>(`/graduates/${data.graduate.id}/follow-ups`, { method: "POST", body: form })).message);
    } catch (err) {
      setError(errorText(err, "Could not save."));
    }
    setSaving(false);
  };

  const studying = form.situation === "studying";
  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>What does she do now?</h3>
      <label className="portal-field">Asked on<input type="date" value={form.date} min={data.graduate.completedOn} max={data.today} onChange={(e) => set("date", e.target.value)} required /></label>
      <label className="portal-field">
        She is
        <select value={form.situation} onChange={(e) => set("situation", e.target.value)} required>
          <option value="">Pick one</option>
          {situations.map((s) => <option key={s} value={s}>{situationNames[s]}</option>)}
        </select>
      </label>
      {isBusy(form.situation) && (
        <>
          <label className="portal-field">{studying ? "College or school" : "Workplace or business"}<input value={form.place} onChange={(e) => set("place", e.target.value)} maxLength={120} /></label>
          <label className="portal-field">{studying ? "Course" : "Her work"}<input value={form.work} onChange={(e) => set("work", e.target.value)} maxLength={120} /></label>
          <label className="portal-field">
            Does it use what she learned here?
            <select value={form.related} onChange={(e) => set("related", e.target.value)}>
              <option value="">Not known</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </label>
        </>
      )}
      <label className="portal-field">Note (optional)<input value={form.note} onChange={(e) => set("note", e.target.value)} maxLength={500} /></label>
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions"><button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button></div>
    </form>
  );
};

export default FollowUpForm;
