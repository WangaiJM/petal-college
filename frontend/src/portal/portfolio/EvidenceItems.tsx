// One trainee's evidence for a unit: each checklist item with its files. Used by the trainee
// herself and by staff; what each may do is decided by the backend and passed in.
import { useState, type ChangeEvent } from "react";
import { api } from "../../api/client";
import type { EvidenceFile, EvidenceItem } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { formatSize } from "../../utils/files";
import { EVIDENCE_TYPES, MAX_FILES_PER_ITEM, evidenceUrl, statusClass, statusName, uploadEvidence } from "./portfolioOptions";

type Props = {
  traineeId: string;
  unitId: string;
  items: EvidenceItem[];
  canUpload: boolean;
  canDecide: boolean; // staff: may accept, return and delete any file
  onChange: () => Promise<void>; // loads the evidence again
};

const EvidenceItems = ({ traineeId, unitId, items, canUpload, canDecide, onChange }: Props) => {
  const [busy, setBusy] = useState(""); // the item or file being worked on
  const [error, setError] = useState<{ itemId: string; text: string } | null>(null);
  const [returning, setReturning] = useState<{ fileId: string; comment: string } | null>(null);

  const run = async (itemId: string, busyId: string, work: () => Promise<unknown>) => {
    setBusy(busyId);
    setError(null);
    try {
      await work();
      setReturning(null);
    } catch (err) {
      setError({ itemId, text: errorText(err, "That did not work. Please try again.") });
    }
    // Even after a failure: some of several files may have been uploaded.
    await onChange().catch(() => undefined);
    setBusy("");
  };

  const handleFiles = (item: EvidenceItem, event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = ""; // so the same file can be picked again
    if (files.length === 0) return;
    run(item.id, item.id, async () => {
      for (const file of files) await uploadEvidence(traineeId, unitId, item.id, file);
    });
  };

  const decide = (itemId: string, file: EvidenceFile, accept: boolean, comment: string) =>
    run(itemId, file.id, () => api(`/portfolio/files/${file.id}/decision`, { method: "POST", body: { accept, comment } }));

  const remove = (itemId: string, file: EvidenceFile) => {
    if (!window.confirm(`Delete ${file.name}? This cannot be undone.`)) return;
    run(itemId, file.id, () => api(`/portfolio/files/${file.id}`, { method: "DELETE" }));
  };

  return (
    <ul className="evidence">
      {items.map((item) => (
        <li key={item.id} className="evidence__item">
          <div className="evidence__head">
            <strong>{item.name}</strong>
            {!item.required && <small className="portal-muted">optional</small>}
            <span className={statusClass[item.status]}>{statusName[item.status]}</span>
          </div>
          {item.note && <p className="portal-muted">{item.note}</p>}

          {item.files.map((file) => (
            <div key={file.id} className="evidence__file">
              <a href={evidenceUrl(file.id)} target="_blank" rel="noreferrer" aria-label={`Open ${file.name}`}>
                {file.mimeType === "application/pdf" ? (
                  <span className="announcement-files__pdf">PDF</span>
                ) : (
                  <img src={evidenceUrl(file.id)} alt="" loading="lazy" />
                )}
              </a>
              <div className="evidence__about">
                <span className="evidence__name">{file.name}</span>
                <small className="portal-muted">
                  {formatSize(file.size)} · {formatDate(file.uploadedAt)}
                  {!file.byTrainee && ` · added by ${file.uploadedByName ?? "the college"}`}
                </small>
                <span>
                  <span className={statusClass[file.status]}>{statusName[file.status]}</span>
                  {file.decidedByName && file.byTrainee && <small className="portal-muted"> by {file.decidedByName}</small>}
                </span>
                {file.comment && <p className="evidence__comment">“{file.comment}”</p>}

                {returning?.fileId === file.id ? (
                  <form
                    className="evidence__return"
                    onSubmit={(event) => {
                      event.preventDefault();
                      decide(item.id, file, false, returning.comment);
                    }}
                  >
                    <label className="portal-field">
                      What should she put right?
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={returning.comment}
                        onChange={(e) => setReturning({ ...returning, comment: e.target.value })}
                        autoFocus
                        required
                      />
                    </label>
                    <div className="portal-form__actions">
                      <button className="portal-button" type="submit" disabled={busy !== ""}>Return it</button>
                      <button className="portal-button portal-button--light" type="button" onClick={() => setReturning(null)}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <span className="evidence__actions">
                    {canDecide && file.status !== "accepted" && (
                      <button type="button" className="link-button" disabled={busy !== ""} onClick={() => decide(item.id, file, true, "")}>Accept</button>
                    )}
                    {canDecide && file.status !== "returned" && (
                      <button type="button" className="link-button" disabled={busy !== ""} onClick={() => setReturning({ fileId: file.id, comment: "" })}>Return</button>
                    )}
                    {(canDecide || (canUpload && file.byTrainee && file.status !== "accepted")) && (
                      <button type="button" className="link-button" disabled={busy !== ""} onClick={() => remove(item.id, file)}>Delete</button>
                    )}
                  </span>
                )}
              </div>
            </div>
          ))}

          {error?.itemId === item.id && <p className="portal-error" role="alert">{error.text}</p>}
          {canUpload && item.files.length < MAX_FILES_PER_ITEM && (
            <label className={`portal-button portal-button--light evidence__add${busy ? " is-disabled" : ""}`}>
              {busy === item.id ? "Uploading…" : "Add photos or PDF"}
              <input type="file" accept={EVIDENCE_TYPES} multiple disabled={busy !== ""} onChange={(event) => handleFiles(item, event)} aria-label={`Add files for ${item.name}`} />
            </label>
          )}
        </li>
      ))}
    </ul>
  );
};

export default EvidenceItems;
