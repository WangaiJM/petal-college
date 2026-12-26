// My Profile: everyone can change their own photo and phone number. The rest is how people log in
// and appear on records, so the office changes it.
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import { useAuth, type User } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import { roleOptions } from "../admin/roleOptions";
import PhotoEditor from "./PhotoEditor";
import { photoUrl } from "./photo";

const MyProfile = () => {
  const { user, setUser } = useAuth();
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  if (!user) return null;

  const name = `${user.firstName} ${user.lastName}`;
  const role = user.isSuperAdmin ? "Super admin" : roleOptions.find((r) => r.value === user.role)?.label;
  const details = [
    ["Name", name],
    ["Role", role],
    ["Position", user.position],
    ["Email", user.email],
    ["Admission number", user.admissionNo],
  ].filter(([, value]) => value);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const data = await api<{ user: User }>("/profile", { method: "PATCH", body: { phone } });
      setUser(data.user);
      setPhone(data.user.phone ?? "");
      setMessage(data.user.phone ? "Your phone number was saved." : "Your phone number was removed.");
    } catch (err) {
      setError(errorText(err, "Could not save the phone number."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>My Profile</h2>
      </div>

      <div className="portal-card profile-card">
        <PhotoEditor
          name={name}
          photoUrl={photoUrl(user.photo)}
          path="/profile/photo"
          canEdit
          onChange={(data: { user: User }) => setUser(data.user)}
        />
        <div className="profile-card__details">
          <dl className="details-list">
            {details.map(([label, value]) => (
              <div key={label} className="details-list__row">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <form className="portal-form profile-card__form" onSubmit={save}>
            <label className="portal-field">
              Phone number
              <input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} placeholder="e.g. 0712 345 678" />
            </label>
            {error && <p className="portal-error" role="alert">{error}</p>}
            {message && <p className="portal-success" role="status">{message}</p>}
            <button className="portal-button" type="submit" disabled={saving || phone.trim() === (user.phone ?? "")}>
              {saving ? "Saving…" : "Save phone number"}
            </button>
          </form>
        </div>
      </div>

      <p className="portal-muted">
        Use a clear, recent photo of your face. It is cut to passport shape from the middle of the picture.
        {user.role === "trainee" && " It is also the photo on your college record."}
      </p>
      <p className="portal-muted">
        If your name, email or anything else is wrong, please tell the college office.{" "}
        {user.role === "trainee" && <><Link to="/portal/my-details">See your full college record</Link> or </>}
        <Link to="/portal/change-password">{user.role === "trainee" ? "change your password" : "Change your password"}</Link>.
      </p>
    </div>
  );
};

export default MyProfile;
