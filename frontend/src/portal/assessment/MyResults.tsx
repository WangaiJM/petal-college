// A trainee's own results, or those of a guardian's trainees. Only released ones are sent.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { TraineeReport } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import ResultsList from "./ResultsList";

const MyResults = () => {
  const { user } = useAuth();
  const isTrainee = user?.role === "trainee";
  const [reports, setReports] = useState<TraineeReport[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ reports: TraineeReport[] }>("/assessment/mine")
      .then((data) => setReports(data.reports))
      .catch((err) => setError(errorText(err, "Could not load the results.")));
  }, []);

  return (
    <div>
      <div className="portal-heading">
        <h2>{isTrainee ? "My Results" : "Results"}</h2>
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !reports ? (
        <p className="portal-muted">Loading results…</p>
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
              <p className="portal-muted">{[report.admissionNo, report.programmeName, report.cohortName].filter(Boolean).join(" · ")}</p>
              <ResultsList report={report} />
            </section>
          ))}
          <p className="portal-muted">These are the college's own results, not official TVET CDACC results.</p>
        </>
      )}
    </div>
  );
};

export default MyResults;
