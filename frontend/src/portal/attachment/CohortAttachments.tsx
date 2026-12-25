// A cohort's attachments: who is placed where, and placing the others.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { CohortAttachmentsData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { statusNames } from "../trainees/traineeOptions";
import PlacementForm, { type Repeated } from "./PlacementForm";
import { datesText, outcomeName, stateClass, stateNames } from "./attachmentOptions";

const CohortAttachments = () => {
  const { id } = useParams();
  const [data, setData] = useState<CohortAttachmentsData | null>(null);
  const [placing, setPlacing] = useState("");
  const [repeated, setRepeated] = useState<Repeated>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    api<CohortAttachmentsData>(`/attachments/cohorts/${id}`).then(setData).catch((err) => setError(errorText(err, "Could not load the attachments.")));
  }, [id, reloads]);

  const back = <p><Link to={`/portal/cohorts/${id}`}>← {data?.cohortName ?? "Cohort"}</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading attachments…</p>}
      </div>
    );
  }

  const trainee = data.trainees.find((t) => t.id === placing);
  const placed = data.trainees.filter((t) => t.attachments.some((a) => a.state !== "stopped")).length;

  return (
    <div>
      {back}
      <div className="portal-heading"><h2>Attachments: {data.cohortName}</h2></div>
      {data.trainees.length > 0 && <p>{placed} of {data.trainees.length} placed</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {trainee && (
        <PlacementForm
          key={trainee.id}
          trainee={trainee}
          weeks={data.weeks}
          repeated={repeated}
          onSaved={(text, next) => {
            setPlacing("");
            setRepeated(next);
            setMessage(text);
            setReloads(reloads + 1);
          }}
          onCancel={() => setPlacing("")}
        />
      )}
      {data.trainees.length === 0 ? (
        <p className="portal-muted">This cohort has no trainees yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Trainee</th><th>Attachment</th>{data.canManage && <th>Actions</th>}</tr></thead>
            <tbody>
              {data.trainees.map((t) => (
                <tr key={t.id} className={t.id === placing ? "is-selected" : undefined}>
                  <td><Link to={`/portal/trainees/${t.id}`}>{t.name}</Link><br /><small className="portal-muted">{t.admissionNo}{t.status !== "active" && ` · ${statusNames[t.status]}`}</small></td>
                  <td>
                    {t.attachments.length === 0 && <span className="portal-muted">Not placed</span>}
                    {t.attachments.map((a) => (
                      <div key={a.id}>
                        <Link to={`/portal/attachments/${a.id}`}>{a.hostName}, {a.town}</Link> <span className={stateClass(a.state)}>{stateNames[a.state]}</span>
                        <br />
                        <small className="portal-muted">{datesText(a)}{a.outcome && ` · ${outcomeName(a.outcome)}, ${a.percent}%`}</small>
                      </div>
                    ))}
                  </td>
                  {data.canManage && (
                    <td className="portal-table__actions">
                      {t.status === "active" && <button type="button" onClick={() => { setPlacing(t.id); setMessage(""); window.scrollTo({ top: 0 }); }}>{t.attachments.length > 0 ? "Place again" : "Place"}</button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CohortAttachments;
