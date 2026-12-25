// Places a trainee at a host organisation, or changes where and when.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Attachment, AttachmentHost, Trainer } from "../../api/types";
import { errorText } from "../../utils/errors";
import TrainerSelect from "../cohorts/TrainerSelect";
import HostForm from "./HostForm";
import { suggestedEnd } from "./attachmentOptions";

// Trainees of a cohort often go on the same dates, so these are kept from one form to the next.
export type Repeated = { startDate: string; endDate: string; assessorId: string };

type Props = {
  trainee: { id: string; name: string };
  attachment?: Attachment; // when changing one
  weeks: number; // the usual length
  repeated?: Repeated;
  onSaved: (message: string, repeated: Repeated) => void;
  onCancel: () => void;
};

const PlacementForm = ({ trainee, attachment, weeks, repeated, onSaved, onCancel }: Props) => {
  const [form, setForm] = useState({
    hostId: attachment?.host?.id ?? "",
    startDate: attachment?.startDate ?? repeated?.startDate ?? "",
    endDate: attachment?.plannedEnd ?? repeated?.endDate ?? "",
    work: attachment?.work ?? "",
    supervisorName: attachment?.supervisorName ?? "",
    supervisorPhone: attachment?.supervisorPhone ?? "",
    assessorId: attachment?.assessorId ?? repeated?.assessorId ?? "",
  });
  const [hosts, setHosts] = useState<AttachmentHost[]>([]);
  const [assessors, setAssessors] = useState<Trainer[]>([]);
  const [addingHost, setAddingHost] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });

  const loadHosts = () => api<{ hosts: AttachmentHost[] }>("/attachments/hosts").then((data) => setHosts(data.hosts));
  useEffect(() => {
    Promise.all([
      api<{ hosts: AttachmentHost[] }>("/attachments/hosts").then((data) => setHosts(data.hosts)),
      api<{ assessors: Trainer[] }>("/attachments/assessors").then((data) => setAssessors(data.assessors)),
    ]).catch((err) => setError(errorText(err, "Could not load the organisations and staff.")));
  }, []);

  const hostAdded = async (id: string) => {
    setAddingHost(false);
    try {
      await loadHosts();
      set("hostId", id);
    } catch (err) {
      setError(errorText(err, "Could not load the organisations."));
    }
  };

  // The last day is filled in from the usual length, until it is typed.
  const setStart = (startDate: string) => {
    const untouched = !form.endDate || form.endDate === suggestedEnd(form.startDate, weeks);
    setForm({ ...form, startDate, endDate: untouched ? suggestedEnd(startDate, weeks) : form.endDate });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const path = attachment ? `/attachments/${attachment.id}` : "/attachments";
      const body = attachment ? form : { ...form, traineeId: trainee.id };
      const data = await api<{ message: string }>(path, { method: attachment ? "PATCH" : "POST", body });
      onSaved(data.message, { startDate: form.startDate, endDate: form.endDate, assessorId: form.assessorId });
    } catch (err) {
      setError(errorText(err, "Could not save the attachment."));
      setSaving(false);
    }
  };

  return (
    <>
      {addingHost && <HostForm onSaved={(_message, id) => hostAdded(id)} onCancel={() => setAddingHost(false)} />}
      <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
        <h3>{attachment ? "Edit attachment" : `Place ${trainee.name}`}</h3>
        <div className="portal-field">
          <label htmlFor="placement-host">Host organisation</label>
          <select id="placement-host" value={form.hostId} onChange={(e) => set("hostId", e.target.value)} required>
            <option value="">Pick one</option>
            {hosts.map((h) => <option key={h.id} value={h.id}>{h.name}, {h.town}</option>)}
          </select>
          {!addingHost && <button type="button" className="link-button" onClick={() => setAddingHost(true)}>Not on the list? Add it</button>}
        </div>
        <label className="portal-field">First day<input type="date" value={form.startDate} onChange={(e) => setStart(e.target.value)} required /></label>
        <label className="portal-field">Last day<input type="date" value={form.endDate} min={form.startDate || undefined} onChange={(e) => set("endDate", e.target.value)} required /></label>
        <label className="portal-field">Section or work (optional)<input value={form.work} onChange={(e) => set("work", e.target.value)} placeholder="e.g. Front office" maxLength={200} /></label>
        <label className="portal-field">Supervisor there (optional)<input value={form.supervisorName} onChange={(e) => set("supervisorName", e.target.value)} maxLength={80} /></label>
        <label className="portal-field">Supervisor's phone (optional)<input type="tel" value={form.supervisorPhone} onChange={(e) => set("supervisorPhone", e.target.value)} maxLength={20} /></label>
        <label className="portal-field">
          College assessor
          <TrainerSelect trainers={assessors} value={form.assessorId} currentName={attachment?.assessorName} onChange={(id) => set("assessorId", id)} />
        </label>
        <p className="portal-muted portal-form__note">The assessor checks her logbook, visits her and enters the marks.</p>
        {error && <p className="portal-error" role="alert">{error}</p>}
        <div className="portal-form__actions">
          <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : attachment ? "Save changes" : "Place her"}</button>
          <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </>
  );
};

export default PlacementForm;
