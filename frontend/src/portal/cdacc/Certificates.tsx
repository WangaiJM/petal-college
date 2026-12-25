// Admin: every certificate the college received, and which are still to be collected.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { CertificateListItem } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { certificateKindName } from "./cdaccOptions";

const Certificates = () => {
  const [certificates, setCertificates] = useState<CertificateListItem[] | null>(null);
  const [view, setView] = useState<"waiting" | "all">("waiting");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ certificates: CertificateListItem[] }>("/cdacc/certificates")
      .then((data) => setCertificates(data.certificates))
      .catch((err) => setError(errorText(err, "Could not load the certificates.")));
  }, []);

  const waiting = (certificates ?? []).filter((c) => !c.collectedOn);
  const shown = view === "waiting" ? waiting : certificates ?? [];
  return (
    <div>
      <div className="portal-heading">
        <h2>Certificates</h2>
      </div>
      <p className="portal-muted">Record a certificate, or that it was collected, on the trainee's own page.</p>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !certificates ? (
        <p className="portal-muted">Loading certificates…</p>
      ) : (
        <>
          <div className="filter-pills">
            <button type="button" className={view === "waiting" ? "is-active" : undefined} aria-pressed={view === "waiting"} onClick={() => setView("waiting")}>To be collected <small>{waiting.length}</small></button>
            <button type="button" className={view === "all" ? "is-active" : undefined} aria-pressed={view === "all"} onClick={() => setView("all")}>All <small>{certificates.length}</small></button>
          </div>
          {shown.length === 0 ? (
            <p className="portal-muted">{view === "waiting" ? "No certificates are waiting to be collected." : "No certificates have been recorded yet."}</p>
          ) : (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead><tr><th>Trainee</th><th>Phone</th><th>Certificate</th><th>Received</th><th>Collected</th></tr></thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id}>
                      <td><Link to={`/portal/trainees/${c.traineeId}`}>{c.name}</Link><br /><small className="portal-muted">{c.admissionNo}</small></td>
                      <td>{c.phone}</td>
                      <td>{c.course}<br /><small className="portal-muted">{[certificateKindName(c.kind), c.number].filter(Boolean).join(" · ")}</small></td>
                      <td>{formatDate(c.receivedOn)}</td>
                      <td>{c.collectedOn ? <>{formatDate(c.collectedOn)}{c.collectedBy && <><br /><small className="portal-muted">by {c.collectedBy}</small></>}</> : "Not yet"}</td>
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

export default Certificates;
