// One day's sessions, with the registers taken and still to take.
import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { api } from "../../api/client";
import type { AttendanceDayData } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import ExtraSession from "./ExtraSession";
import LowestAttendance from "./LowestAttendance";
import { attendedText, dayName, registerPath } from "./attendanceOptions";

const AttendanceDay = () => {
  const isAdmin = useAuth().user?.role === "admin";
  const passedMessage = (useLocation().state as { message?: string } | null)?.message ?? "";
  // The day is in the address, so that coming back from a register shows the same one.
  const [params, setParams] = useSearchParams();
  const date = params.get("date") ?? "";
  const [data, setData] = useState<AttendanceDayData | null>(null);
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    api<AttendanceDayData>(`/attendance/day${date ? `?date=${date}` : ""}`)
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((err) => setError(errorText(err, "Could not load the sessions.")));
  }, [date]);

  const isFuture = data !== null && data.date > data.today;
  return (
    <div>
      <div className="portal-heading">
        <h2>Attendance</h2>
        {data && !isFuture && data.cohorts.length > 0 && !addOpen && (
          <button type="button" className="portal-button portal-button--light" onClick={() => setAddOpen(true)}>Another session</button>
        )}
      </div>
      {passedMessage && <p className="portal-success" role="status">{passedMessage}</p>}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {!data ? (
        !error && <p className="portal-muted">Loading the sessions…</p>
      ) : data.cohorts.length === 0 ? (
        <p className="portal-muted">You have no registers to take: they are taken by each unit's trainer and the cohort's coordinator. To see a cohort's attendance, open the cohort.</p>
      ) : (
        <>
          <div className="portal-toolbar">
            <label className="fee-filter">
              Day
              <input type="date" value={data.date} onChange={(e) => e.target.value && setParams({ date: e.target.value })} />
            </label>
          </div>
          {data.holiday && <p className="portal-notice">The calendar has a holiday on this day: {data.holiday}.</p>}
          {addOpen && <ExtraSession cohorts={data.cohorts} date={data.date} onCancel={() => setAddOpen(false)} />}

          <div className="portal-heading portal-heading--section"><h3>{dayName(data.date)}</h3></div>
          {data.sessions.length === 0 ? (
            <p className="portal-muted">Nothing is on the timetable for this day.</p>
          ) : (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Unit</th>
                    <th>Cohort</th>
                    {isAdmin && <th>Trainer</th>}
                    <th>Room</th>
                    <th>Register</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sessions.map((s) => (
                    <tr key={`${s.cohortId}-${s.unitId}-${s.start}`}>
                      <td className="nowrap">{s.start}–{s.end}</td>
                      <td>
                        {s.unitName}
                        <br />
                        <small className="portal-muted">{s.unitCode}</small>
                      </td>
                      <td>{s.cohortName}</td>
                      {isAdmin && <td>{s.trainerName}</td>}
                      <td>{s.roomName}</td>
                      <td>
                        {s.register ? (
                          <Link to={registerPath({ ...s, date: data.date })}>{attendedText(s.register)}</Link>
                        ) : isFuture ? (
                          <span className="portal-muted">Not yet</span>
                        ) : (
                          <Link to={registerPath({ ...s, date: data.date })}>Take register</Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="portal-heading portal-heading--section"><h3>Attendance so far</h3></div>
          <ul className="attendance-links">
            {data.cohorts.map((c) => <li key={c.cohortId}><Link to={`/portal/cohorts/${c.cohortId}/attendance`}>{c.cohortName}</Link></li>)}
          </ul>
          {isAdmin && <LowestAttendance />}
        </>
      )}
    </div>
  );
};

export default AttendanceDay;
