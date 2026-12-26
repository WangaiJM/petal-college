// A trainee's own record, or a guardian's trainees. They can look; the office makes corrections.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { Trainee } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import PhotoEditor from "../profile/PhotoEditor";
import TraineeDetails from "./TraineeDetails";
import { fullName } from "./traineeOptions";
import { traineePhotoUrl } from "./traineePhoto";

const MyDetails = () => {
  const { user, setUser } = useAuth();
  const isTrainee = user?.role === "trainee";
  const [trainees, setTrainees] = useState<Trainee[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ trainees: Trainee[] }>("/trainees/mine")
      .then((data) => setTrainees(data.trainees))
      .catch((err) => setError(errorText(err, "Could not load the details.")));
  }, []);

  // Only a trainee can do this, and it is her own photo, so the one in the top bar changes too.
  const setPhoto = (id: string, photo?: string) => {
    setTrainees((list) => list && list.map((t) => (t.id === id ? { ...t, photo } : t)));
    if (user) setUser({ ...user, photo: photo && `/trainees/photos/${photo}` });
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>{isTrainee ? "My Details" : "My Trainees"}</h2>
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !trainees ? (
        <p className="portal-muted">Loading details…</p>
      ) : trainees.length === 0 ? (
        <p className="portal-muted">
          {isTrainee
            ? "Your college record is not linked to this login yet. Please contact the college office."
            : "No trainee is linked to your account yet. Please contact the college office."}
        </p>
      ) : (
        <>
          {trainees.map((t) => (
            <section key={t.id} className="portal-card">
              <h3>{fullName(t)}</h3>
              <div className="profile-card">
                <PhotoEditor
                  name={fullName(t)}
                  photoUrl={traineePhotoUrl(t.photo)}
                  path={`/trainees/${t.id}/photo`}
                  canEdit={isTrainee}
                  onChange={(data: { photo?: string }) => setPhoto(t.id, data.photo)}
                />
                <TraineeDetails trainee={t} />
              </div>
            </section>
          ))}
          <p className="portal-muted">If anything here is wrong, please tell the college office.</p>
        </>
      )}
    </div>
  );
};

export default MyDetails;
