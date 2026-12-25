// The documents of an application, by kind, with adding and removing. Used by the applicant on her
// own page and by the office.
import { useState, type ReactNode } from "react";
import type { ApplicationDocument, DocumentKind } from "../../api/types";
import { errorText } from "../../utils/errors";
import { formatSize } from "../../utils/files";
import { DOCUMENT_TYPES, MAX_FILES_PER_KIND, documentKinds } from "./applicationOptions";

type Props = {
  documents: ApplicationDocument[];
  canUpload: boolean;
  canRemove: boolean;
  showName: (document: ApplicationDocument) => ReactNode; // the office can open the file; the applicant only sees its name
  upload: (kind: DocumentKind, file: File) => Promise<void>;
  remove: (id: string) => Promise<void>;
  onChange: () => Promise<void>;
};

const DocumentUploads = ({ documents, canUpload, canRemove, showName, upload, remove, onChange }: Props) => {
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");

  const run = async (name: string, action: () => Promise<void>) => {
    setBusy(name);
    setError("");
    try {
      await action();
      await onChange();
    } catch (err) {
      setError(errorText(err, "That did not work. Please try again."));
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      {error && <p className="documents__error" role="alert">{error}</p>}
      <ul className="documents">
        {documentKinds.map((kind) => {
          const files = documents.filter((d) => d.kind === kind.value);
          return (
            <li key={kind.value}>
              <strong>{kind.label}</strong>
              {files.length === 0 && kind.value !== "other" && <span className="documents__missing">Not received yet</span>}
              {files.map((file) => (
                <div key={file.id} className="documents__file">
                  <span>{showName(file)} <small>({formatSize(file.size)})</small></span>
                  {canRemove && (
                    <button type="button" disabled={busy !== ""} aria-label={`Remove ${file.name}`} onClick={() => window.confirm(`Remove ${file.name}?`) && run(file.id, () => remove(file.id))}>
                      Remove
                    </button>
                  )}
                </div>
              ))}
              {canUpload && files.length < MAX_FILES_PER_KIND && (
                <label className="documents__add">
                  {busy === kind.value ? "Uploading…" : files.length > 0 ? "Add another file" : "Add a photo or PDF"}
                  <input
                    type="file"
                    accept={DOCUMENT_TYPES}
                    disabled={busy !== ""}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = ""; // so the same file can be picked again after a problem
                      if (file) run(kind.value, () => upload(kind.value, file));
                    }}
                  />
                </label>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
};

export default DocumentUploads;
