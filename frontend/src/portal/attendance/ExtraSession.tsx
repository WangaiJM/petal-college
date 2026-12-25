// Opens a register for a session that isn't on the timetable, e.g. a make-up lesson.
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import type { AttendanceDayData } from "../../api/types";
import { registerPath } from "./attendanceOptions";

type Props = { cohorts: AttendanceDayData["cohorts"]; date: string; onCancel: () => void };

const ExtraSession = ({ cohorts, date, onCancel }: Props) => {
  const navigate = useNavigate();
  const [cohortId, setCohortId] = useState(cohorts[0].cohortId);
  const [unitId, setUnitId] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const cohort = cohorts.find((c) => c.cohortId === cohortId) ?? cohorts[0];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    navigate(registerPath({ cohortId, unitId, date, start, end }));
  };

  return (
    <form className="portal-card portal-form portal-form--wide" onSubmit={handleSubmit}>
      <h3>A session that is not on the timetable</h3>
      <div className="portal-form__row">
        <label className="portal-field">
          Cohort
          <select value={cohortId} onChange={(e) => { setCohortId(e.target.value); setUnitId(""); }}>
            {cohorts.map((c) => <option key={c.cohortId} value={c.cohortId}>{c.cohortName}</option>)}
          </select>
        </label>
        <label className="portal-field">
          Unit
          <select value={unitId} onChange={(e) => setUnitId(e.target.value)} required>
            <option value="">Pick a unit</option>
            {cohort.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>
        <label className="portal-field">
          From
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
        </label>
        <label className="portal-field">
          To
          <input type="time" value={end} min={start} onChange={(e) => setEnd(e.target.value)} required />
        </label>
      </div>
      <div className="portal-form__actions">
        <button className="portal-button" type="submit">Open the register</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default ExtraSession;
