// The guardians who can follow this trainee in the portal. Optional. Admins link and unlink them.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Guardian, Trainee } from "../../api/types";
import { errorText } from "../../utils/errors";

type Props = { trainee: Trainee; canEdit: boolean; onChange: () => Promise<void> };

const emptyForm = { email: "", firstName: "", lastName: "", phone: "" };

const GuardiansCard = ({ trainee, canEdit, onChange }: Props) => {
  const [values, setValues] = useState(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const send = async (path: string, method: "POST" | "DELETE", body?: unknown) => {
    setWorking(true);
    setMessage("");
    setError("");
    try {
      const data = await api<{ message: string }>(path, { method, body });
      setMessage(data.message);
      setFormOpen(false);
      setValues(emptyForm);
      await onChange();
    } catch (err) {
      setError(errorText(err, "Could not save the guardian."));
    } finally {
      setWorking(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(`/trainees/${trainee.id}/guardians`, "POST", values);
  };

  const unlink = (guardian: Guardian) => {
    if (!window.confirm(`Unlink ${guardian.firstName} ${guardian.lastName}? They will no longer see this trainee. Their account stays.`)) return;
    send(`/trainees/${trainee.id}/guardians/${guardian.id}`, "DELETE");
  };

  return (
    <div className="portal-card">
      <h3>Guardians</h3>
      {message && <p className="portal-success" role="status">{message}</p>}
      {trainee.guardians.length === 0 ? (
        <p className="portal-muted">No guardian is linked. It is optional.</p>
      ) : (
        <ul className="details-people">
          {trainee.guardians.map((g) => (
            <li key={g.id}>
              <strong>{g.firstName} {g.lastName}</strong> · {[g.email, g.phone].filter(Boolean).join(" · ")}{" "}
              {canEdit && (
                <button type="button" className="link-button" disabled={working} onClick={() => unlink(g)}>Unlink</button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && !formOpen && (
        <button type="button" className="portal-button portal-button--light" onClick={() => { setFormOpen(true); setMessage(""); setError(""); }}>
          Link a guardian
        </button>
      )}
      {formOpen && (
        <form className="portal-form portal-form--grid" onSubmit={handleSubmit}>
          <p className="portal-muted portal-form__note">
            If this email already has a guardian account, that account is linked and only the email is needed. Otherwise
            an account is made, and they are emailed a link to choose a password.
          </p>
          <label className="portal-field">
            Email
            <input type="email" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} required />
          </label>
          <label className="portal-field">
            First name
            <input value={values.firstName} onChange={(e) => setValues({ ...values, firstName: e.target.value })} />
          </label>
          <label className="portal-field">
            Last name
            <input value={values.lastName} onChange={(e) => setValues({ ...values, lastName: e.target.value })} />
          </label>
          <label className="portal-field">
            Phone (optional)
            <input type="tel" value={values.phone} onChange={(e) => setValues({ ...values, phone: e.target.value })} maxLength={30} />
          </label>
          {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
          <div className="portal-form__actions">
            <button className="portal-button" type="submit" disabled={working}>{working ? "Saving…" : "Link guardian"}</button>
            <button className="portal-button portal-button--light" type="button" onClick={() => { setFormOpen(false); setError(""); }}>Cancel</button>
          </div>
        </form>
      )}
      {!formOpen && error && <p className="portal-error" role="alert">{error}</p>}
    </div>
  );
};

export default GuardiansCard;
