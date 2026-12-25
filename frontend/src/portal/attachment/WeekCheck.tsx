// The assessor accepts a week of the logbook, or returns it with a comment.
import { useState } from "react";
import { api } from "../../api/client";
import type { LogbookWeek } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { attachmentId: string; week: LogbookWeek; onSaved: (message: string) => void };

const WeekCheck = ({ attachmentId, week, onSaved }: Props) => {
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const decide = async (accept: boolean) => {
    setSaving(true);
    setError("");
    try {
      const body = { accept, comment, updatedAt: week.entry?.updatedAt };
      onSaved((await api<{ message: string }>(`/attachments/${attachmentId}/weeks/${week.week}/check`, { method: "POST", body })).message);
    } catch (err) {
      setError(errorText(err, "Could not save."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="logbook__check">
      <input aria-label="Comment on this week" placeholder="Comment (needed to return it)" value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} />
      <button type="button" className="portal-button" disabled={saving} onClick={() => decide(true)}>Accept</button>
      <button type="button" className="portal-button portal-button--light" disabled={saving || !comment.trim()} onClick={() => decide(false)}>Return to her</button>
      {error && <p className="portal-error" role="alert">{error}</p>}
    </div>
  );
};

export default WeekCheck;
