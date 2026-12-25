// One application. Admins see everything and decide; the bursar sees who it is and records the fee.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../api/client";
import type { ApplicationDetail } from "../../api/types";
import DocumentUploads from "../../pages/Apply/DocumentUploads";
import { missingKinds, uploadDocument } from "../../pages/Apply/applicationOptions";
import "../../pages/Apply/Apply.scss";
import { formatDate, formatDateTime } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { idTypeNames } from "../trainees/traineeOptions";
import AdmitForm from "./AdmitForm";
import ApplicationFee from "./ApplicationFee";
import MessageForm from "./MessageForm";
import { ageOf, documentUrl, letterUrl, officeStatus, statusClass } from "./officeOptions";

const ApplicationPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<ApplicationDetail | null>(null);
  const [form, setForm] = useState<"" | "admit" | "ask" | "decline">("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<ApplicationDetail>(`/applications/${id}`)), [id]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the application.")));
  }, [load]);

  const open = (name: typeof form) => {
    setForm(name);
    setMessage("");
    setError("");
  };
  const done = async (doneMessage: string) => {
    open("");
    await load().catch((err) => setError(errorText(err, "Saved, but the page could not be reloaded.")));
    setMessage(doneMessage);
  };

  const reopen = async () => {
    setBusy(true);
    try {
      await done((await api<{ message: string }>(`/applications/${id}/reopen`, { method: "POST" })).message);
    } catch (err) {
      setError(errorText(err, "Could not open it again."));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!window.confirm("Delete this application and its documents? This can't be undone.")) return;
    setBusy(true);
    try {
      await api(`/applications/${id}`, { method: "DELETE" });
      navigate("/portal/applications");
    } catch (err) {
      setError(errorText(err, "Could not delete it."));
      setBusy(false);
    }
  };

  const back = <p><Link to="/portal/applications">← Applications</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading the application…</p>}
      </div>
    );
  }

  const { details: d, documents, similar } = data; // only sent to admins
  const undecided = data.status === "new" || data.status === "asked";
  const missing = documents ? missingKinds(documents) : [];
  const warnings = [...missing.map((m) => `Missing: ${m}`), ...(data.feeAmount > 0 && !data.feePaid ? ["The application fee is not paid"] : [])];
  const rows: [string, string | undefined][] = d
    ? [
        ["Course", `${data.programme}, ${data.intake} intake`],
        ["Date of birth", `${formatDate(d.dateOfBirth)} (age ${ageOf(d.dateOfBirth)})`],
        [idTypeNames[d.idType], d.idNumber],
        ["Phone", data.phone],
        ["Email", d.email ?? "None given"],
        ["KCSE mean grade", d.kcseGrade ?? "No KCSE result"],
        ["Other certificates", d.otherQualification],
        ["Contact", `${d.contactName}, ${d.contactPhone}`],
        ["Sponsor", d.sponsor],
        ["Her comment", d.comment],
      ]
    : [["Course", `${data.programme}, ${data.intake} intake`], ["Phone", data.phone]];

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>{data.name}</h2>
        <span className={statusClass[data.status]}>{officeStatus[data.status]}</span>
      </div>
      <p className="portal-muted">{data.number} · Sent {formatDateTime(data.sentAt)}{data.decidedAt && ` · Decided ${formatDateTime(data.decidedAt)}`}</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {data.trainee && (
        <p>
          Trainee <Link to={`/portal/trainees/${data.trainee.id}`}>{data.trainee.admissionNo}</Link> · <a href={letterUrl(data.id)} target="_blank" rel="noreferrer">Admission letter (PDF)</a>
        </p>
      )}
      {similar && undecided && similar.applications.length + similar.trainees.length > 0 && (
        <p className="portal-notice">
          Same ID number or phone:{" "}
          {similar.applications.map((s) => <span key={s.id}><Link to={`/portal/applications/${s.id}`}>{s.label}</Link> </span>)}
          {similar.trainees.map((s) => <span key={s.id}>trainee <Link to={`/portal/trainees/${s.id}`}>{s.label}</Link> </span>)}
        </p>
      )}

      <section className="portal-card">
        <h3>Details</h3>
        <dl className="details-list">
          {rows.filter(([, value]) => value).map(([label, value]) => (
            <div key={label} className="details-list__row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {documents && (
        <section className="portal-card">
          <h3>Documents</h3>
          <DocumentUploads
            documents={documents}
            canUpload={undecided}
            canRemove
            showName={(document) => <a href={documentUrl(data.id, document.id)} target="_blank" rel="noreferrer">{document.name}</a>}
            upload={(kind, file) => uploadDocument(`/applications/${data.id}/documents`, kind, file)}
            remove={async (documentId) => { await api(`/applications/${data.id}/documents/${documentId}`, { method: "DELETE" }); }}
            onChange={load}
          />
        </section>
      )}

      <ApplicationFee key={data.fee?.id ?? "unpaid"} application={data} onDone={done} />

      {d && data.status !== "admitted" && (
        <section className="portal-card">
          <h3>Decision</h3>
          {data.message && <p className="application-message"><strong>Told her:</strong> {data.message}</p>}
          {form === "admit" ? (
            <AdmitForm application={data} warnings={warnings} onDone={done} onCancel={() => open("")} />
          ) : form === "ask" ? (
            <MessageForm key="ask" path={`/applications/${data.id}/ask`} label="What do you need from her?" button="Ask her" start={missing.length > 0 ? `Please send: ${missing.join(", ").toLowerCase()}.` : ""} onDone={done} onCancel={() => open("")} />
          ) : form === "decline" ? (
            <MessageForm key="decline" path={`/applications/${data.id}/decline`} label="Reason, which she will read" button="Decline" start="" onDone={done} onCancel={() => open("")} />
          ) : undecided ? (
            <div className="cdacc-actions">
              <button type="button" className="portal-button" disabled={busy} onClick={() => open("admit")}>Admit her</button>
              <button type="button" className="portal-button portal-button--light" disabled={busy} onClick={() => open("ask")}>Ask for something</button>
              <button type="button" className="portal-button portal-button--light" disabled={busy} onClick={() => open("decline")}>Decline</button>
              <button type="button" className="link-button" disabled={busy} onClick={remove}>Delete</button>
            </div>
          ) : (
            <div className="cdacc-actions">
              <button type="button" className="portal-button portal-button--light" disabled={busy} onClick={reopen}>Open it again</button>
              <button type="button" className="link-button" disabled={busy} onClick={remove}>Delete</button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default ApplicationPage;
