// The attachments on a trainee's record page. Not shown to staff who may not see them.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ApiRequestError, api } from "../../api/client";
import type { AttachmentRow } from "../../api/types";
import { errorText } from "../../utils/errors";
import { datesText, outcomeName, stateClass, stateNames } from "./attachmentOptions";

type Props = { traineeId: string };

const AttachmentCard = ({ traineeId }: Props) => {
  const [rows, setRows] = useState<AttachmentRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ attachments: AttachmentRow[] }>(`/attachments/trainees/${traineeId}`)
      .then((data) => setRows(data.attachments))
      .catch((err) => {
        if (err instanceof ApiRequestError && err.status === 403) return;
        setError(errorText(err, "Could not load her attachment."));
      });
  }, [traineeId]);

  if (!rows && !error) return null;
  return (
    <section className="portal-card">
      <h3>Industrial attachment</h3>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {rows?.length === 0 && <p className="portal-muted">Not placed yet.</p>}
      {rows?.map((a) => (
        <p key={a.id}>
          <Link to={`/portal/attachments/${a.id}`}>{a.hostName}, {a.town}</Link> <span className={stateClass(a.state)}>{stateNames[a.state]}</span>
          <br />
          <small className="portal-muted">{datesText(a)}{a.outcome && ` · ${outcomeName(a.outcome)}, ${a.percent}%`}</small>
        </p>
      ))}
    </section>
  );
};

export default AttachmentCard;
