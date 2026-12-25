// Admin: the times of the college day, and the rooms.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Period, Room } from "../../api/types";
import { errorText } from "../../utils/errors";

// New ones have no id yet. `key` tells the rows apart on screen.
type Row<T> = Omit<T, "id"> & { id?: string; key: number };
type Settings = { periods: Period[]; rooms: Room[] };

let nextKey = 1;
const withKeys = <T extends { id: string }>(items: T[]) => items.map((item) => ({ ...item, key: nextKey++ }));

const TimetableSettings = () => {
  const [periods, setPeriods] = useState<Row<Period>[] | null>(null);
  const [rooms, setRooms] = useState<Row<Room>[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const show = (settings: Settings) => {
    setPeriods(withKeys(settings.periods));
    setRooms(withKeys(settings.rooms));
  };

  useEffect(() => {
    api<Settings>("/timetable/settings")
      .then(show)
      .catch((err) => setError(errorText(err, "Could not load the periods and rooms.")));
  }, []);

  if (!periods) {
    return (
      <div>
        <div className="portal-heading"><h2>Periods and Rooms</h2></div>
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading periods…</p>}
      </div>
    );
  }

  const setPeriod = (key: number, changes: Partial<Period>) => setPeriods(periods.map((p) => (p.key === key ? { ...p, ...changes } : p)));
  // A new period starts when the last one ends.
  const addPeriod = () => setPeriods([...periods, { key: nextKey++, name: "", start: periods.at(-1)?.end ?? "08:00", end: "", isBreak: false }]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const result = await api<Settings & { message: string }>("/timetable/settings", { method: "PUT", body: { periods, rooms } });
      show(result);
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not save the periods and rooms."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="portal-heading"><h2>Periods and Rooms</h2></div>
      <form className="portal-card" onSubmit={handleSubmit}>
        <h3>Periods of the day</h3>
        <p className="portal-muted portal-form__note">The same for every cohort, Monday to Friday. Breaks have no lessons.</p>
        {periods.map((p, i) => (
          <div key={p.key} className="settings-row">
            <input className="settings-row__name" aria-label={`Name of period ${i + 1}`} placeholder="e.g. Session 1" value={p.name} maxLength={40} required onChange={(e) => setPeriod(p.key, { name: e.target.value })} />
            <input type="time" aria-label={`Start of period ${i + 1}`} value={p.start} required onChange={(e) => setPeriod(p.key, { start: e.target.value })} />
            <input type="time" aria-label={`End of period ${i + 1}`} value={p.end} required onChange={(e) => setPeriod(p.key, { end: e.target.value })} />
            <label><input type="checkbox" checked={p.isBreak} onChange={(e) => setPeriod(p.key, { isBreak: e.target.checked })} /> Break</label>
            <button type="button" className="link-button" aria-label={`Remove period ${i + 1}`} onClick={() => setPeriods(periods.filter((x) => x.key !== p.key))}>Remove</button>
          </div>
        ))}
        <p className="settings-row"><button type="button" className="link-button" onClick={addPeriod}>Add a period</button></p>

        <div className="portal-heading portal-heading--section"><h3>Rooms</h3></div>
        {rooms.length === 0 && <p className="portal-muted">No rooms yet. With rooms, the timetable warns when one is used twice at the same time.</p>}
        {rooms.map((room, i) => (
          <div key={room.key} className="settings-row">
            <input className="settings-row__name" aria-label={`Name of room ${i + 1}`} placeholder="e.g. Computer lab" value={room.name} maxLength={40} required onChange={(e) => setRooms(rooms.map((r) => (r.key === room.key ? { ...r, name: e.target.value } : r)))} />
            <button type="button" className="link-button" aria-label={`Remove room ${i + 1}`} onClick={() => setRooms(rooms.filter((r) => r.key !== room.key))}>Remove</button>
          </div>
        ))}
        <p className="settings-row"><button type="button" className="link-button" onClick={() => setRooms([...rooms, { key: nextKey++, name: "" }])}>Add a room</button></p>

        {error && <p className="portal-error" role="alert">{error}</p>}
        {message && <p className="portal-success" role="status">{message}</p>}
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
      </form>
    </div>
  );
};

export default TimetableSettings;
