// One trainee's record: details, photo, login and guardians. Admins edit; staff can look.
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { api } from "../../api/client";
import type { Trainee } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { managesFees } from "../fees/feeOptions";
import { errorText } from "../../utils/errors";
import ResultsCard from "../assessment/ResultsCard";
import AttendanceCard from "../attendance/AttendanceCard";
import AttachmentCard from "../attachment/AttachmentCard";
import OfficialCard from "../cdacc/OfficialCard";
import GuardiansCard from "./GuardiansCard";
import LoginCard from "./LoginCard";
import PhotoEditor from "../profile/PhotoEditor";
import { traineePhotoUrl } from "./traineePhoto";
import TraineeDetails from "./TraineeDetails";
import TraineeForm from "./TraineeForm";
import { fullName } from "./traineeOptions";

const TraineePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const passedMessage = (useLocation().state as { message?: string } | null)?.message ?? "";

  const [trainee, setTrainee] = useState<Trainee | null>(null);
  const [message, setMessage] = useState(passedMessage);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    api<{ trainee: Trainee }>(`/trainees/${id}`)
      .then((data) => setTrainee(data.trainee))
      .catch((err) => setError(errorText(err, "Could not load the trainee.")));
  }, [id]);

  const reload = async () => {
    const data = await api<{ trainee: Trainee }>(`/trainees/${id}`);
    setTrainee(data.trainee);
  };

  const handleSaved = (savedMessage: string) => {
    setEditing(false);
    setMessage(savedMessage);
    reload().catch((err) => setError(errorText(err, "Could not load the trainee.")));
  };

  const remove = async () => {
    if (!trainee) return;
    const login = trainee.login ? ", her photo and her login" : " and her photo";
    if (!window.confirm(`Delete the record of ${fullName(trainee)}${login}? This cannot be undone. If she has left the college, set her status to Withdrawn instead.`)) return;
    setError("");
    try {
      const data = await api<{ message: string }>(`/trainees/${id}`, { method: "DELETE" });
      navigate("/portal/trainees", { state: { message: data.message } });
    } catch (err) {
      setError(errorText(err, "Could not delete the record."));
    }
  };

  const back = <p><Link to="/portal/trainees">← All trainees</Link></p>;
  if (!trainee) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading trainee…</p>}
      </div>
    );
  }

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>{fullName(trainee)}</h2>
        {isAdmin && !editing && (
          <button type="button" className="portal-button" onClick={() => { setEditing(true); setMessage(""); }}>Edit details</button>
        )}
      </div>
      {managesFees(user) && <p><Link to={`/portal/fees/trainees/${trainee.id}`}>Her fees</Link></p>}
      {trainee.applicationId && <p><Link to={`/portal/applications/${trainee.applicationId}`}>Her application</Link></p>}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {editing ? (
        <TraineeForm trainee={trainee} onSaved={handleSaved} onCancel={() => setEditing(false)} />
      ) : (
        <div className="portal-card profile-card">
          <PhotoEditor
            name={fullName(trainee)}
            photoUrl={traineePhotoUrl(trainee.photo)}
            path={`/trainees/${trainee.id}/photo`}
            canEdit={isAdmin}
            onChange={(data: { photo?: string }) => setTrainee({ ...trainee, photo: data.photo })}
          />
          <TraineeDetails trainee={trainee} />
        </div>
      )}

      <ResultsCard traineeId={trainee.id} />
      <AttendanceCard traineeId={trainee.id} />
      <AttachmentCard traineeId={trainee.id} />
      <OfficialCard traineeId={trainee.id} programmeName={trainee.programmeName} canEdit={isAdmin} />
      {isAdmin && <LoginCard trainee={trainee} onChange={reload} />}
      <GuardiansCard trainee={trainee} canEdit={isAdmin} onChange={reload} />

      {isAdmin && (
        <p className="portal-page-end">
          <button type="button" className="portal-button portal-button--light" onClick={remove}>Delete this record</button>
        </p>
      )}
    </div>
  );
};

export default TraineePage;
