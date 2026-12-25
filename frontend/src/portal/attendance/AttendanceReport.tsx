// One trainee's attendance: each unit, then the sessions she missed or came late to.
import type { TraineeAttendance } from "../../api/types";
import Percent from "./Percent";
import { attendedText, dayName, statusClass, statusLabel } from "./attendanceOptions";

type Props = { report: TraineeAttendance };

const AttendanceReport = ({ report }: Props) => {
  if (report.overall.sessions === 0) return <p className="portal-muted">No registers have been taken yet.</p>;
  return (
    <>
      <p><strong><Percent tally={report.overall} minPercent={report.minPercent} /></strong> · {attendedText(report.overall)}</p>
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Unit</th>
              <th>Attendance</th>
              <th>Sessions</th>
            </tr>
          </thead>
          <tbody>
            {report.units.map((u) => (
              <tr key={u.unit.id}>
                <td>{u.unit.name}</td>
                <td><Percent tally={u} minPercent={report.minPercent} /></td>
                <td>{attendedText(u)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {report.notPresent.length > 0 && (
        <details className="fee-details">
          <summary>Late, absent or excused: {report.notPresent.length}</summary>
          <ul className="fee-list">
            {report.notPresent.map((s) => (
              <li key={s.id}>
                <span className={statusClass(s.status)}>{statusLabel(s.status)}</span> {dayName(s.date)}, {s.start}–{s.end} · {s.unitName}
                {s.note && ` · ${s.note}`}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
};

export default AttendanceReport;
