// A trainee's own attachment and logbook, or how a guardian's trainees are doing in theirs.
import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";
import type { Attachment, MyAttachments } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import AttachmentDetails from "./AttachmentDetails";
import AttachmentResult from "./AttachmentResult";
import Logbook from "./Logbook";
import { count, letterUrl, visitNames } from "./attachmentOptions";

const MyAttachment = () => {
  const isTrainee = useAuth().user?.role === "trainee";
  const [trainees, setTrainees] = useState<MyAttachments | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setTrainees((await api<{ trainees: MyAttachments }>("/attachments/mine")).trainees), []);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the attachment.")));
  }, [load]);

  const changed = (text: string) => {
    setMessage(text);
    load().catch((err) => setError(errorText(err, "Saved, but the page could not be reloaded.")));
  };

  const show = (a: Attachment) => (
    <div key={a.id}>
      <section className="portal-card">
        <AttachmentDetails attachment={a} />
        {isTrainee ? (
          <p><a href={letterUrl(a.id)} target="_blank" rel="noreferrer">Letter to take there (PDF)</a></p>
        ) : (
          a.state !== "coming" && <p>Logbook: {a.weeksDue - a.weeksMissing} of {count(a.weeksDue, "week")} written · {count(a.visitsMade, "visit")} from the college</p>
        )}
        {a.visits.length > 0 && <p className="portal-muted">From the college: {a.visits.map((v) => `${visitNames[v.kind].toLowerCase()} on ${formatDate(v.date)}`).join(", ")}</p>}
      </section>
      {a.result && <section className="portal-card"><h3>Result</h3><AttachmentResult result={a.result} /></section>}
      {isTrainee && <Logbook attachment={a} mode={a.result ? "read" : "write"} onChange={changed} />}
    </div>
  );

  return (
    <div>
      <div className="portal-heading"><h2>{isTrainee ? "My Attachment" : "Attachment"}</h2></div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!trainees ? (
        !error && <p className="portal-muted">Loading the attachment…</p>
      ) : trainees.length === 0 ? (
        <p className="portal-muted">
          {isTrainee ? "Your college record is not linked to this login yet. Please contact the college office." : "No trainee is linked to your account yet. Please contact the college office."}
        </p>
      ) : (
        trainees.map((t) => (
          <div key={t.id}>
            {!isTrainee && <div className="portal-heading portal-heading--section"><h3>{t.name} <small className="portal-muted">{t.admissionNo}</small></h3></div>}
            {t.attachments.length === 0 ? (
              <p className="portal-muted">{isTrainee ? "You have not been placed for industrial attachment yet. The college will tell you when it is time." : "She has not been placed for industrial attachment yet."}</p>
            ) : (
              t.attachments.map(show)
            )}
          </div>
        ))
      )}
    </div>
  );
};

export default MyAttachment;
