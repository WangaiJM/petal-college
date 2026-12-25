// Emails a reminder to everyone who owes at least a chosen amount, at most once a week.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { ReminderPreview } from "../../api/types";
import { formatDateTime } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { amountText, kes } from "./feeOptions";

const FeeReminders = () => {
  const [typed, setTyped] = useState("1000");
  const [minBalance, setMinBalance] = useState(1000); // what the list below is for
  const [data, setData] = useState<ReminderPreview | null>(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<ReminderPreview>(`/fees/reminders?minBalance=${minBalance}`)), [minBalance]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the list.")));
  }, [load]);

  const reachable = data?.rows.filter((r) => r.emails > 0) ?? [];
  const emails = reachable.reduce((sum, r) => sum + r.emails, 0);

  const send = async () => {
    if (!window.confirm(`Send ${emails} ${emails === 1 ? "email" : "emails"} about balances of ${kes(minBalance)} or more?`)) return;
    setSending(true);
    setMessage("");
    setError("");
    try {
      const result = await api<{ message: string }>("/fees/reminders", { method: "POST", body: { minBalance } });
      await load();
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not send the reminders."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Fee Reminders</h2>
      </div>
      <form className="portal-toolbar" onSubmit={(e) => { e.preventDefault(); setMessage(""); setError(""); setMinBalance(Number(typed)); }}>
        <label className="fee-filter">Those who owe at least KES <input type="number" min={1} step={1} required value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
        <button type="submit" className="portal-button portal-button--light">Show</button>
      </form>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!data ? (
        !error && <p className="portal-muted">Loading the list…</p>
      ) : (
        <>
          {data.last && <p className="portal-muted">Last sent {formatDateTime(data.last.at)} to {data.last.emails} {data.last.emails === 1 ? "address" : "addresses"}.</p>}
          {data.canSendAt ? (
            <p className="portal-notice">Reminders can be sent once a week. The next can go on {formatDateTime(data.canSendAt)}.</p>
          ) : (
            reachable.length > 0 && <p><button type="button" className="portal-button" disabled={sending} onClick={send}>{sending ? "Sending…" : `Send ${emails} ${emails === 1 ? "email" : "emails"}`}</button></p>
          )}
          {data.rows.length === 0 ? (
            <p className="portal-muted">Nobody owes that much.</p>
          ) : (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead><tr><th>Trainee</th><th>Cohort</th><th>Balance (KES)</th><th>Emails</th></tr></thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.id}>
                      <td><Link to={`/portal/fees/trainees/${r.id}`}>{r.name}</Link><br /><small className="portal-muted">{r.admissionNo}</small></td>
                      <td>{r.cohortName ?? "–"}</td>
                      <td>{amountText(r.balance)}</td>
                      <td>{r.emails > 0 ? r.emails : <span className="portal-muted">No email address</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default FeeReminders;
