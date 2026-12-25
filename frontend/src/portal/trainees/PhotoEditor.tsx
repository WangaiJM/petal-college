// A trainee's passport photo, with buttons to change or remove it.
import { useRef, useState } from "react";
import { api } from "../../api/client";
import type { Trainee } from "../../api/types";
import { errorText } from "../../utils/errors";
import { initialsOf } from "../initials";
import { fullName } from "./traineeOptions";
import { PHOTO_TYPES, traineePhotoUrl, uploadTraineePhoto } from "./traineePhoto";

type Props = {
  trainee: Trainee;
  canEdit: boolean;
  onChange: (photo?: string) => void;
};

const PhotoEditor = ({ trainee, canEdit, onChange }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = fullName(trainee);

  const choose = async (file: File | undefined) => {
    if (input.current) input.current.value = ""; // so the same file can be chosen again
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      onChange(await uploadTraineePhoto(trainee.id, file));
    } catch (err) {
      setError(errorText(err, "Could not save the photo."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Remove the photo of ${name}?`)) return;
    setBusy(true);
    setError("");
    try {
      await api(`/trainees/${trainee.id}/photo`, { method: "DELETE" });
      onChange(undefined);
    } catch (err) {
      setError(errorText(err, "Could not remove the photo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="photo-editor">
      {trainee.photo ? (
        <img className="photo-editor__photo" src={traineePhotoUrl(trainee.photo)} alt={`Passport photo of ${name}`} />
      ) : (
        <span className="photo-editor__photo photo-editor__photo--empty" aria-hidden="true">{initialsOf(name)}</span>
      )}
      {canEdit && (
        <div className="photo-editor__actions">
          <input ref={input} type="file" accept={PHOTO_TYPES} hidden onChange={(e) => choose(e.target.files?.[0])} />
          <button type="button" className="portal-button portal-button--light" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Saving…" : trainee.photo ? "Change photo" : "Add photo"}
          </button>
          {trainee.photo && (
            <button type="button" className="link-button" disabled={busy} onClick={remove}>Remove</button>
          )}
        </div>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
    </div>
  );
};

export default PhotoEditor;
