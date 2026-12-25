// Admin: what a trainee needs before she counts as ready to register with CDACC.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { errorText } from "../../utils/errors";
import { checkDetails } from "./cdaccOptions";

type Checks = { details: string[]; competent: boolean; portfolio: boolean; fees: boolean };

const RegistrationChecks = () => {
  const [checks, setChecks] = useState<Checks | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Checks>("/cdacc/checks").then(setChecks).catch((err) => setError(errorText(err, "Could not load the checks.")));
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      setMessage((await api<{ message: string }>("/cdacc/checks", { method: "PUT", body: checks })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the checks."));
    } finally {
      setSaving(false);
    }
  };

  const setDetail = (value: string, on: boolean) => {
    if (checks) setChecks({ ...checks, details: on ? [...checks.details, value] : checks.details.filter((d) => d !== value) });
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Registration Checks</h2>
      </div>
      <p className="portal-muted">
        What a trainee needs before she is shown as ready for a unit. An admin can still add someone who isn't ready. The first settings are a guess: change them to what CDACC asks for.
      </p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!checks ? (
        !error && <p className="portal-muted">Loading checks…</p>
      ) : (
        <form className="portal-card portal-form" onSubmit={handleSubmit}>
          <h3>On her record</h3>
          {checkDetails.map((d) => (
            <label key={d.value} className="portal-field portal-field--inline">
              <input type="checkbox" checked={checks.details.includes(d.value)} onChange={(e) => setDetail(d.value, e.target.checked)} />
              {d.label}
            </label>
          ))}
          <h3>In the unit</h3>
          <label className="portal-field portal-field--inline">
            <input type="checkbox" checked={checks.competent} onChange={(e) => setChecks({ ...checks, competent: e.target.checked })} />
            The college has released a Competent result
          </label>
          <label className="portal-field portal-field--inline">
            <input type="checkbox" checked={checks.portfolio} onChange={(e) => setChecks({ ...checks, portfolio: e.target.checked })} />
            All required evidence is accepted
          </label>
          <h3>Fees</h3>
          <label className="portal-field portal-field--inline">
            <input type="checkbox" checked={checks.fees} onChange={(e) => setChecks({ ...checks, fees: e.target.checked })} />
            She owes no fees
          </label>
          <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save checks"}</button>
        </form>
      )}
    </div>
  );
};

export default RegistrationChecks;
