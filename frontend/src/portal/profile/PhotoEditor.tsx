// Someone's passport photo, with buttons to change or remove it.
import { useRef, useState } from "react";
import { api, uploadFile } from "../../api/client";
import { errorText } from "../../utils/errors";
import { initialsOf } from "../initials";
import { PHOTO_TYPES, makePassportPhoto } from "./photo";

type Props<Reply> = {
  name: string;
  photoUrl?: string;
  path: string; // where the photo is saved (POST) and removed (DELETE)
  canEdit: boolean;
  onChange: (reply: Reply) => void; // gets the backend's answer
};

const PhotoEditor = <Reply,>({ name, photoUrl, path, canEdit, onChange }: Props<Reply>) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (work: () => Promise<Reply>, failed: string) => {
    setBusy(true);
    setError("");
    try {
      onChange(await work());
    } catch (err) {
      setError(errorText(err, failed));
    } finally {
      setBusy(false);
    }
  };

  const choose = (file: File | undefined) => {
    if (input.current) input.current.value = ""; // so the same file can be chosen again
    if (file) run(async () => uploadFile<Reply>(path, await makePassportPhoto(file)), "Could not save the photo.");
  };

  const remove = () => {
    if (!window.confirm(`Remove the photo of ${name}?`)) return;
    run(() => api<Reply>(path, { method: "DELETE" }), "Could not remove the photo.");
  };

  return (
    <div className="photo-editor">
      {photoUrl ? (
        <img className="photo-editor__photo" src={photoUrl} alt={`Passport photo of ${name}`} />
      ) : (
        <span className="photo-editor__photo photo-editor__photo--empty" aria-hidden="true">{initialsOf(name)}</span>
      )}
      {canEdit && (
        <div className="photo-editor__actions">
          <input ref={input} type="file" accept={PHOTO_TYPES} hidden onChange={(e) => choose(e.target.files?.[0])} />
          <button type="button" className="portal-button portal-button--light" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Saving…" : photoUrl ? "Change photo" : "Add photo"}
          </button>
          {photoUrl && (
            <button type="button" className="link-button" disabled={busy} onClick={remove}>Remove</button>
          )}
        </div>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
    </div>
  );
};

export default PhotoEditor;
