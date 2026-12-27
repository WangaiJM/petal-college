// Issues certificates to those who have completed a short course and don't have one.
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { CollegeCertificatesData } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";

type Props = { ready: CollegeCertificatesData["ready"]; today: string; onDone: (message: string) => void };

const IssueCertificates = ({ ready, today, onDone }: Props) => {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [issuedOn, setIssuedOn] = useState(today);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const possible = ready.filter((t) => t.completedOn);

  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };

  const issue = async () => {
    setSaving(true);
    setError("");
    try {
      onDone((await api<{ message: string }>("/certificates", { method: "POST", body: { traineeIds: [...picked], issuedOn } })).message);
    } catch (err) {
      setError(errorText(err, "Could not issue the certificates."));
    }
    setSaving(false);
  };

  return (
    <section className="portal-card">
      <h3>To be issued</h3>
      {ready.length === 0 ? (
        <p className="portal-muted">Nobody is waiting. Trainees show here once they are marked as completed, under Progression.</p>
      ) : (
        <>
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Tick everyone"
                      checked={possible.length > 0 && picked.size === possible.length}
                      disabled={possible.length === 0}
                      onChange={(e) => setPicked(new Set(e.target.checked ? possible.map((t) => t.traineeId) : []))}
                    />
                  </th>
                  <th>Trainee</th><th>Course</th><th>Completed</th>
                </tr>
              </thead>
              <tbody>
                {ready.map((t) => (
                  <tr key={t.traineeId}>
                    <td><input type="checkbox" aria-label={`Tick ${t.name}`} checked={picked.has(t.traineeId)} disabled={!t.completedOn} onChange={() => toggle(t.traineeId)} /></td>
                    <td>{t.name}<br /><small className="portal-muted">{t.admissionNo}</small></td>
                    <td>{t.course}</td>
                    <td>{t.completedOn ? formatDate(t.completedOn) : <Link to={`/portal/trainees/${t.traineeId}`}>Enter the date first</Link>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {error && <p className="portal-error" role="alert">{error}</p>}
          <div className="certificate-issue">
            <label className="portal-field">Date on the certificates<input type="date" value={issuedOn} max={today} onChange={(e) => setIssuedOn(e.target.value)} /></label>
            <button type="button" className="portal-button" disabled={saving || picked.size === 0 || !issuedOn} onClick={issue}>
              {saving ? "Issuing…" : `Issue ${picked.size || ""} ${picked.size === 1 ? "certificate" : "certificates"}`}
            </button>
          </div>
          <p className="portal-muted">Check the names first: they are printed as they are on the record, and can't be changed on a certificate that was issued.</p>
        </>
      )}
    </section>
  );
};

export default IssueCertificates;
