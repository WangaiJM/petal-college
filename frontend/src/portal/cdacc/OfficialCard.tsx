// CDACC results and certificates on a trainee's record page. Not shown to staff who may not see
// all her results.
import { useCallback, useEffect, useState } from "react";
import { ApiRequestError, api } from "../../api/client";
import type { Certificate, OfficialRecord } from "../../api/types";
import { errorText } from "../../utils/errors";
import CertificateForm from "./CertificateForm";
import CertificateList from "./CertificateList";
import OfficialList from "./OfficialList";

type Props = { traineeId: string; programmeName?: string; canEdit: boolean };

const OfficialCard = ({ traineeId, programmeName, canEdit }: Props) => {
  const [record, setRecord] = useState<OfficialRecord | null>(null);
  const [editing, setEditing] = useState<Certificate | "new" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setRecord(await api<OfficialRecord>(`/cdacc/trainees/${traineeId}`)), [traineeId]);
  useEffect(() => {
    load().catch((err) => {
      if (err instanceof ApiRequestError && err.status === 403) return;
      setError(errorText(err, "Could not load her CDACC results."));
    });
  }, [load]);

  const handleSaved = (savedMessage: string) => {
    setEditing(null);
    setMessage(savedMessage);
    load().catch((err) => setError(errorText(err, "Could not load her CDACC results.")));
  };

  if (!record && !error) return null;
  return (
    <section className="portal-card">
      <h3>CDACC results</h3>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {record && (
        <>
          <OfficialList entries={record.entries} />
          <h4 className="results-list__title">Certificates</h4>
          {record.certificates.length === 0 && <p className="portal-muted">None received yet.</p>}
          {editing ? (
            <CertificateForm
              key={editing === "new" ? "new" : editing.id}
              traineeId={traineeId}
              course={programmeName ?? ""}
              certificate={editing === "new" ? undefined : editing}
              onSaved={handleSaved}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <>
              <CertificateList certificates={record.certificates} onEdit={canEdit ? (c) => { setEditing(c); setMessage(""); } : undefined} />
              {canEdit && <p><button type="button" className="portal-button portal-button--light" onClick={() => { setEditing("new"); setMessage(""); }}>Record a certificate</button></p>}
            </>
          )}
        </>
      )}
    </section>
  );
};

export default OfficialCard;
