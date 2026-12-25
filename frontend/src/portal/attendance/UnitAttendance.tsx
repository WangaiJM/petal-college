// One unit in one cohort: each trainee's attendance, and every register taken.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { UnitAttendanceData } from "../../api/types";
import { errorText } from "../../utils/errors";
import Percent from "./Percent";
import { attendedText, dayName, registerPath } from "./attendanceOptions";

const UnitAttendance = () => {
  const { id, unitId } = useParams();
  const [data, setData] = useState<UnitAttendanceData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<UnitAttendanceData>(`/attendance/cohorts/${id}/units/${unitId}`)
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the attendance.")));
  }, [id, unitId]);

  const back = <p><Link to={`/portal/cohorts/${id}/attendance`}>← Attendance{data && ` of ${data.cohortName}`}</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading attendance…</p>}
      </div>
    );
  }

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>Attendance: {data.unit.name}</h2>
        {data.canTake && <Link className="portal-button" to="/portal/attendance">Take a register</Link>}
      </div>
      <p className="portal-muted">{data.cohortName} · {data.unit.code}</p>
      {data.registers.length === 0 ? (
        <p className="portal-muted">No registers have been taken for this unit yet.</p>
      ) : (
        <>
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Trainee</th>
                  <th>Attendance</th>
                  <th>Present</th>
                  <th>Late</th>
                  <th>Absent</th>
                  <th>Excused</th>
                </tr>
              </thead>
              <tbody>
                {data.trainees.map((t) => (
                  <tr key={t.id}>
                    <td>
                      {t.name}
                      <br />
                      <small className="portal-muted">{t.admissionNo}</small>
                    </td>
                    <td><Percent tally={t} minPercent={data.minPercent} /></td>
                    <td>{t.present}</td>
                    <td>{t.late}</td>
                    <td>{t.absent}</td>
                    <td>{t.excused}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="portal-heading portal-heading--section"><h3>Registers</h3></div>
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Time</th>
                  <th>Attended</th>
                  <th>Taken by</th>
                </tr>
              </thead>
              <tbody>
                {data.registers.map((r) => (
                  <tr key={r.id}>
                    <td><Link to={registerPath({ cohortId: data.cohortId, unitId: data.unit.id, date: r.date, start: r.start, end: r.end })}>{dayName(r.date)}</Link></td>
                    <td className="nowrap">{r.start}–{r.end}</td>
                    <td>{attendedText(r)}</td>
                    <td>{r.takenByName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default UnitAttendance;
