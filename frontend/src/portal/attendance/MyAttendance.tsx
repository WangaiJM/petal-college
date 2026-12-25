// A trainee's own attendance, or that of a guardian's trainees.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { TraineeAttendance } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import AttendanceReport from "./AttendanceReport";

const MyAttendance = () => {
  const isTrainee = useAuth().user?.role === "trainee";
  const [reports, setReports] = useState<TraineeAttendance[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ reports: TraineeAttendance[] }>("/attendance/mine")
      .then((data) => setReports(data.reports))
      .catch((err) => setError(errorText(err, "Could not load the attendance.")));
  }, []);

  return (
    <div>
      <div className="portal-heading"><h2>{isTrainee ? "My Attendance" : "Attendance"}</h2></div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !reports ? (
        <p className="portal-muted">Loading attendance…</p>
      ) : reports.length === 0 ? (
        <p className="portal-muted">
          {isTrainee
            ? "Your college record is not linked to this login yet. Please contact the college office."
            : "No trainee is linked to your account yet. Please contact the college office."}
        </p>
      ) : (
        <>
          {reports.map((report) => (
            <section key={report.traineeId} className="portal-card">
              <h3>{report.name}</h3>
              <p className="portal-muted">{report.admissionNo}</p>
              <AttendanceReport report={report} />
            </section>
          ))}
          <p className="portal-muted">Late counts as attended; excused does not. If something is wrong, tell the unit's trainer.</p>
        </>
      )}
    </div>
  );
};

export default MyAttendance;
