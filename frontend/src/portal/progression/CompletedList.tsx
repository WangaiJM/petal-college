// Everyone who has completed, with her transcript and what came from CDACC.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { CompletedTrainee } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { people, transcriptUrl } from "./progressionOptions";

const certificateNames = { waiting: "To be collected", collected: "Collected" };

const CompletedList = () => {
  const [trainees, setTrainees] = useState<CompletedTrainee[] | null>(null);
  const [year, setYear] = useState("");
  const [cohort, setCohort] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ trainees: CompletedTrainee[] }>("/progression/completed")
      .then((data) => setTrainees(data.trainees))
      .catch((err) => setError(errorText(err, "Could not load the list.")));
  }, []);

  if (error) return <p className="portal-error" role="alert">{error}</p>;
  if (!trainees) return <p className="portal-muted">Loading the list…</p>;
  if (trainees.length === 0) return <p className="portal-muted">Nobody has completed yet.</p>;

  const years = [...new Set(trainees.flatMap((t) => t.completedOn?.slice(0, 4) ?? []))].sort().reverse();
  const cohorts = [...new Set(trainees.flatMap((t) => t.cohortName ?? []))].sort();
  const shown = trainees.filter((t) => (!year || t.completedOn?.startsWith(year)) && (!cohort || t.cohortName === cohort));

  return (
    <>
      <div className="portal-toolbar">
        <select aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select aria-label="Cohort" value={cohort} onChange={(e) => setCohort(e.target.value)}>
          <option value="">All cohorts</option>
          {cohorts.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <p className="portal-muted">{people(shown.length)}</p>
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead><tr><th>Trainee</th><th>Cohort</th><th>Completed</th><th>Phone</th><th>CDACC units</th><th>CDACC certificate</th><th>Transcript</th></tr></thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t.id}>
                <td><Link to={`/portal/trainees/${t.id}`}>{t.name}</Link><br /><small className="portal-muted">{t.admissionNo}</small></td>
                <td>{t.cohortName ?? "–"}<br /><small className="portal-muted">{t.programmeName}</small></td>
                <td>{t.completedOn ? formatDate(t.completedOn) : "–"}</td>
                <td>{t.phone}</td>
                <td>{t.officialUnits > 0 ? `${t.officialUnits} Competent` : "–"}</td>
                <td>{t.certificate ? certificateNames[t.certificate] : "–"}</td>
                <td><a href={transcriptUrl(t.id)} target="_blank" rel="noreferrer">PDF</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default CompletedList;
