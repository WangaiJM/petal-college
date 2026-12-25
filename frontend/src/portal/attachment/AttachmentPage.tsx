// One trainee's attachment, for staff: details, logbook, visits and result.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../api/client";
import type { AttachmentPageData } from "../../api/types";
import { errorText } from "../../utils/errors";
import AttachmentDetails from "./AttachmentDetails";
import AttachmentResult from "./AttachmentResult";
import Logbook from "./Logbook";
import MarksForm from "./MarksForm";
import PlacementForm from "./PlacementForm";
import StopForm from "./StopForm";
import Visits from "./Visits";
import { letterUrl } from "./attachmentOptions";

const AttachmentPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<AttachmentPageData | null>(null);
  const [form, setForm] = useState<"" | "edit" | "stop">("");
  const [version, setVersion] = useState(0); // goes up after each change, so the marks start afresh
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<AttachmentPageData>(`/attachments/${id}`)), [id]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the attachment.")));
  }, [load]);

  const changed = async (text: string) => {
    setForm("");
    setError("");
    setMessage(text);
    try {
      await load();
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorText(err, "Saved, but the page could not be reloaded."));
    }
  };

  const act = async (question: string, path: string, after?: () => void) => {
    if (!window.confirm(question)) return;
    setMessage("");
    setError("");
    try {
      const result = await api<{ message: string }>(`/attachments/${id}${path}`, { method: "DELETE" });
      if (after) after();
      else await changed(result.message);
    } catch (err) {
      setError(errorText(err, "Could not save."));
    }
  };

  const back = <p><Link to="/portal/attachments">← Attachments</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading the attachment…</p>}
      </div>
    );
  }

  const { attachment: a, canManage, canAssess, today } = data;
  const empty = !a.result && a.visits.length === 0 && a.weeks.every((w) => !w.entry) && data.criteria.every((c) => c.mark === undefined);

  return (
    <div>
      {back}
      <div className="portal-heading"><h2>Attachment: {a.traineeName}</h2></div>
      <p>
        <Link to={`/portal/trainees/${a.traineeId}`}>{a.admissionNo}</Link> · {a.cohortName} · {a.programmeName} ·{" "}
        <a href={letterUrl(a.id)} target="_blank" rel="noreferrer">Letter to the host (PDF)</a>
      </p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {form === "edit" ? (
        <PlacementForm trainee={{ id: a.traineeId, name: a.traineeName }} attachment={a} weeks={0} onSaved={changed} onCancel={() => setForm("")} />
      ) : form === "stop" ? (
        <StopForm attachment={a} today={today} onSaved={changed} onCancel={() => setForm("")} />
      ) : (
        <section className="portal-card">
          <AttachmentDetails attachment={a} />
          {canManage && !a.result && (
            <p className="attachment-actions">
              <button type="button" className="link-button" onClick={() => { setForm("edit"); setMessage(""); }}>Edit</button>
              {a.stoppedOn ? (
                <button type="button" className="link-button" onClick={() => act("Take back the early end? The attachment goes on until its planned last day.", "/stop")}>Take back the early end</button>
              ) : (
                a.startDate <= today && <button type="button" className="link-button" onClick={() => { setForm("stop"); setMessage(""); }}>End early</button>
              )}
              {empty && <button type="button" className="link-button" onClick={() => act("Delete this attachment?", "", () => navigate(`/portal/cohorts/${a.cohortId}/attachments`))}>Delete</button>}
            </p>
          )}
        </section>
      )}

      {a.state !== "stopped" && a.state !== "coming" && (
        <section className="portal-card">
          <div className="portal-heading">
            <h3>Result</h3>
            {a.result && data.canRelease && <button type="button" className="link-button" onClick={() => act("Take back this result? She will no longer see it until it is released again.", "/release")}>Take back to correct</button>}
          </div>
          {a.result ? <AttachmentResult result={a.result} /> : <MarksForm key={version} data={data} onChange={changed} />}
        </section>
      )}
      <Visits attachment={a} today={today} visitsNeeded={data.visitsNeeded} canEdit={canAssess} onChange={changed} />
      <Logbook attachment={a} mode={canAssess ? "check" : "read"} onChange={changed} />
    </div>
  );
};

export default AttachmentPage;
