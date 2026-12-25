// The attendance on a trainee's record page. Not shown to staff who may not see it.
import { useEffect, useState } from "react";
import { ApiRequestError, api } from "../../api/client";
import type { TraineeAttendance } from "../../api/types";
import { errorText } from "../../utils/errors";
import AttendanceReport from "./AttendanceReport";

type Props = { traineeId: string };

const AttendanceCard = ({ traineeId }: Props) => {
  const [report, setReport] = useState<TraineeAttendance | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ report: TraineeAttendance }>(`/attendance/trainees/${traineeId}`)
      .then((data) => setReport(data.report))
      .catch((err) => {
        if (err instanceof ApiRequestError && err.status === 403) return;
        setError(errorText(err, "Could not load her attendance."));
      });
  }, [traineeId]);

  if (!report && !error) return null;
  return (
    <section className="portal-card">
      <h3>Attendance</h3>
      {report ? <AttendanceReport report={report} /> : <p className="portal-error" role="alert">{error}</p>}
    </section>
  );
};

export default AttendanceCard;
