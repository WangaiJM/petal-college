// The marks for an attachment. The assessor enters them; an admin releases the result.
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { AttachmentPageData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { attachmentNeeds, markedByNames } from "./attachmentOptions";

type Props = { data: AttachmentPageData; onChange: (message: string) => void };

const MarksForm = ({ data, onChange }: Props) => {
  const { attachment, criteria, canAssess, canRelease } = data;
  const [marks, setMarks] = useState<Record<string, string>>(() => Object.fromEntries(criteria.map((c) => [c.id, c.mark === undefined ? "" : String(c.mark)])));
  const [comment, setComment] = useState(data.comment);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const saved = criteria.every((c) => (c.mark === undefined ? "" : String(c.mark)) === marks[c.id]) && comment === data.comment;
  const complete = criteria.every((c) => marks[c.id] !== "");
  const total = criteria.reduce((sum, c) => sum + (Number(marks[c.id]) || 0), 0);
  const outOf = criteria.reduce((sum, c) => sum + c.outOf, 0);
  // What is left besides the result itself. It warns, but doesn't stop the release.
  const missing = attachmentNeeds(attachment, data.visitsNeeded).filter((need) => need !== "Result" && need !== "No assessor");

  const send = async (path: string, method: "PUT" | "POST", body?: unknown) => {
    setSaving(true);
    setError("");
    try {
      onChange((await api<{ message: string }>(`/attachments/${attachment.id}/${path}`, { method, body })).message);
    } catch (err) {
      setError(errorText(err, "Could not save."));
    } finally {
      setSaving(false);
    }
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    send("marks", "PUT", { marks: criteria.map((c) => ({ criterionId: c.id, mark: marks[c.id] === "" ? null : Number(marks[c.id]) })), comment });
  };
  const release = () => {
    const warning = missing.length > 0 ? `Still to do: ${missing.join(", ").toLowerCase()}. ` : "";
    if (window.confirm(`${warning}Release this result? She and her guardians will see it.`)) send("release", "POST");
  };

  return (
    <form onSubmit={save}>
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead><tr><th>Marked</th><th>By</th><th>Mark</th></tr></thead>
          <tbody>
            {criteria.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{markedByNames[c.by]}</td>
                <td className="nowrap">
                  <input className="attachment-mark" type="number" min={0} max={c.outOf} step="any" aria-label={`Mark for ${c.name}`} value={marks[c.id]} disabled={!canAssess} onChange={(e) => setMarks({ ...marks, [c.id]: e.target.value })} /> of {c.outOf}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Total: <strong>{total}</strong> of {outOf}{complete && outOf > 0 && ` · ${Math.floor((total * 1000) / outOf + 1e-6) / 10}%`} · pass mark {data.passMark}%{!data.confirmed && " (placeholder)"}</p>
      <label className="portal-field">Comment (she sees it with the result)<textarea rows={3} value={comment} maxLength={1000} disabled={!canAssess} onChange={(e) => setComment(e.target.value)} /></label>
      {error && <p className="portal-error" role="alert">{error}</p>}
      <div className="portal-form__actions">
        {canAssess && <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save marks"}</button>}
        {canRelease && attachment.state === "to-assess" && complete && saved && data.confirmed && (
          <button type="button" className="portal-button portal-button--light" disabled={saving} onClick={release}>Release the result</button>
        )}
      </div>
      {canRelease && !data.confirmed && <p className="portal-notice">Before a result can be released, check and save the <Link to="/portal/attachments/settings">Attachment Settings</Link>.</p>}
      {attachment.state === "on" && <p className="portal-muted">The result can be released once the attachment is over.</p>}
      {canAssess && !canRelease && <p className="portal-muted">An admin releases the result once all marks are in and the attachment is over.</p>}
    </form>
  );
};

export default MarksForm;
