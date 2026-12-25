// Adds an event, or changes one. For a repeating event, onlyDate changes just that date; otherwise
// the whole series is changed, starting from its first date.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Audience, CalendarEvent, EventCategory, EventRepeat } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import { canAnnounceToEveryone } from "../announcements/announcementOptions";
import { categories, repeats } from "./calendarOptions";

type Props = {
  event?: CalendarEvent; // left out for a new one
  onlyDate: boolean;
  startDate: string; // for a new one
  onSaved: (message: string) => void;
  onCancel: () => void;
};

const audienceOptions: { value: Audience; label: string }[] = [
  { value: "staff", label: "Staff" },
  { value: "trainee", label: "Trainees" },
  { value: "guardian", label: "Guardians" },
  { value: "public", label: "Everyone, on the website's Home page" },
];

const EventForm = ({ event, onlyDate, startDate, onSaved, onCancel }: Props) => {
  const { user } = useAuth();
  const isSeries = Boolean(event?.repeat) && !onlyDate;
  const first = (isSeries ? event?.seriesStartDate : event?.startDate) ?? startDate;
  const last = (isSeries ? event?.seriesEndDate : event?.endDate) ?? "";
  const [values, setValues] = useState({
    title: event?.title ?? "",
    description: event?.description ?? "",
    category: event?.category ?? ("other" as EventCategory),
    startDate: first,
    endDate: last === first ? "" : last,
    startTime: event?.startTime ?? "",
    endTime: event?.endTime ?? "",
    location: event?.location ?? "",
    repeat: (isSeries ? event?.repeat : undefined) ?? ("none" as EventRepeat),
    repeatUntil: (isSeries && event?.repeatUntil) || "",
    audience: event?.audience ?? (["staff", "trainee"] as Audience[]),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (changes: Partial<typeof values>) => setValues({ ...values, ...changes });
  const toggle = (audience: Audience) =>
    set({ audience: values.audience.includes(audience) ? values.audience.filter((a) => a !== audience) : [...values.audience, audience] });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const path = !event ? "/events" : onlyDate ? `/events/${event.id}/dates/${event.startDate}` : `/events/${event.id}`;
      const method = !event ? "POST" : onlyDate ? "PUT" : "PATCH";
      onSaved((await api<{ message: string }>(path, { method, body: values })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the event."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--wide" onSubmit={handleSubmit}>
      <h3>{!event ? "New event" : onlyDate ? "Change this date only" : isSeries ? "Change every date" : "Edit event"}</h3>
      <label className="portal-field">
        Title
        <input value={values.title} onChange={(e) => set({ title: e.target.value })} minLength={3} maxLength={150} placeholder="e.g. Term 1 opens" required />
      </label>
      <div className="portal-form__row">
        <label className="portal-field">
          Kind
          <select value={values.category} onChange={(e) => set({ category: e.target.value as EventCategory })}>
            {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
        <label className="portal-field">
          Place (optional)
          <input value={values.location} onChange={(e) => set({ location: e.target.value })} maxLength={150} />
        </label>
        <label className="portal-field">
          {isSeries ? "First day" : "Day"}
          <input type="date" value={values.startDate} onChange={(e) => set({ startDate: e.target.value })} required />
        </label>
        <label className="portal-field">
          Last day (if longer than one)
          <input type="date" value={values.endDate} min={values.startDate} onChange={(e) => set({ endDate: e.target.value })} />
        </label>
        <label className="portal-field">
          From (empty for all day)
          <input type="time" value={values.startTime} onChange={(e) => set({ startTime: e.target.value })} />
        </label>
        <label className="portal-field">
          To (optional)
          <input type="time" value={values.endTime} onChange={(e) => set({ endTime: e.target.value })} />
        </label>
        {!onlyDate && (
          <label className="portal-field">
            Repeats
            <select value={values.repeat} onChange={(e) => set({ repeat: e.target.value as EventRepeat })}>
              {repeats.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </label>
        )}
        {!onlyDate && values.repeat !== "none" && (
          <label className="portal-field">
            {values.repeat === "yearly" ? "Until (empty for every year)" : "Until"}
            <input type="date" value={values.repeatUntil} min={values.startDate} onChange={(e) => set({ repeatUntil: e.target.value })} required={values.repeat !== "yearly"} />
          </label>
        )}
      </div>
      <label className="portal-field">
        Details (optional)
        <textarea rows={3} value={values.description} onChange={(e) => set({ description: e.target.value })} maxLength={3000} />
      </label>
      <fieldset className="portal-checkboxes">
        <legend>Who should see it?</legend>
        {audienceOptions
          .filter((o) => canAnnounceToEveryone(user) || o.value === "staff" || o.value === "trainee")
          .map((o) => (
            <label key={o.value}>
              <input type="checkbox" checked={values.audience.includes(o.value)} onChange={() => toggle(o.value)} />
              {o.label}
            </label>
          ))}
      </fieldset>
      <p className="portal-muted portal-form__note">Staff can see every event.</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : event ? "Save changes" : "Add event"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default EventForm;
