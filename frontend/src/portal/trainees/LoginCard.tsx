// Admin: a trainee's portal login, or the buttons that make one.
import { useState } from "react";
import { api } from "../../api/client";
import type { Trainee } from "../../api/types";
import { formatDateTime } from "../../utils/date";
import { errorText } from "../../utils/errors";

type Props = { trainee: Trainee; onChange: () => Promise<void> };

const LoginCard = ({ trainee, onChange }: Props) => {
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const hasLeft = trainee.status === "completed" || trainee.status === "withdrawn";

  const createLogin = async (sendLink: boolean) => {
    setWorking(true);
    setError("");
    try {
      const data = await api<{ message: string; password?: string }>(`/trainees/${trainee.id}/login`, {
        method: "POST",
        body: { sendLink },
      });
      setMessage(data.message);
      setPassword(data.password ?? "");
      await onChange();
    } catch (err) {
      setError(errorText(err, "Could not create the login."));
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="portal-card">
      <h3>Portal login</h3>
      {message && <p className="portal-success" role="status">{message}</p>}
      {password && (
        <div className="portal-notice">
          Temporary password: <span className="one-time-password">{password}</span>
          <br />
          Give it to her now: it isn't shown again. She chooses her own when she first logs in.
        </div>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}

      {trainee.login ? (
        <p>
          She logs in with <strong>{trainee.admissionNo}</strong>
          {trainee.login.email && <> or <strong>{trainee.login.email}</strong></>}.{" "}
          {!trainee.login.isActive
            ? "The login is switched off."
            : trainee.login.lastLoginAt
              ? `Last login: ${formatDateTime(trainee.login.lastLoginAt)}.`
              : "She has not logged in yet."}
        </p>
      ) : hasLeft ? (
        <p className="portal-muted">No login. She has left the college.</p>
      ) : (
        <>
          <p className="portal-muted">No login yet. She will log in with {trainee.admissionNo}.</p>
          <div className="portal-form__actions">
            {trainee.email && (
              <button type="button" className="portal-button" disabled={working} onClick={() => createLogin(true)}>
                Create and email her a link
              </button>
            )}
            <button
              type="button"
              className={`portal-button${trainee.email ? " portal-button--light" : ""}`}
              disabled={working}
              onClick={() => createLogin(false)}
            >
              Create with a temporary password
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default LoginCard;
