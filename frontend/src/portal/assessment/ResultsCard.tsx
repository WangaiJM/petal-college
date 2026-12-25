// The results on a trainee's record page. Not shown to staff who may not see all her results.
import { useEffect, useState } from "react";
import { ApiRequestError, api } from "../../api/client";
import type { TraineeReport } from "../../api/types";
import { errorText } from "../../utils/errors";
import { transcriptUrl } from "../progression/progressionOptions";
import ResultsList from "./ResultsList";

type Props = { traineeId: string };

const ResultsCard = ({ traineeId }: Props) => {
  const [report, setReport] = useState<TraineeReport | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ report: TraineeReport }>(`/assessment/trainees/${traineeId}`)
      .then((data) => setReport(data.report))
      .catch((err) => {
        if (err instanceof ApiRequestError && err.status === 403) return;
        setError(errorText(err, "Could not load her results."));
      });
  }, [traineeId]);

  if (!report && !error) return null;
  return (
    <section className="portal-card">
      <h3>Results</h3>
      {report && <p><a href={transcriptUrl(traineeId)} target="_blank" rel="noreferrer">Transcript (PDF)</a></p>}
      {report ? <ResultsList report={report} /> : <p className="portal-error" role="alert">{error}</p>}
    </section>
  );
};

export default ResultsCard;
