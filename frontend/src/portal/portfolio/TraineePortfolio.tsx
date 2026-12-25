// Staff: one trainee's evidence in one unit. The trainer checks it here and the internal verifier signs it off.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { TraineePortfolioData } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import EvidenceItems from "./EvidenceItems";
import { verificationClass, verificationName } from "./portfolioOptions";

const TraineePortfolio = () => {
  const { id, unitId } = useParams();
  const path = `/portfolio/trainees/${id}/units/${unitId}`;
  const [data, setData] = useState<TraineePortfolioData | null>(null);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => setData(await api<TraineePortfolioData>(path)), [path]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the evidence.")));
  }, [load]);

  const send = async (method: "PUT" | "DELETE", body?: { agreed: boolean; comment: string }) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await api<{ message: string }>(`${path}/verification`, { method, body });
      setMessage(result.message);
      setComment("");
      await load();
    } catch (err) {
      setError(errorText(err, "Could not save this."));
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading evidence…</p>;
  }
  const { trainee, unit, summary, verification } = data;
  const signedOff = verification?.status === "agreed";

  return (
    <div>
      {data.cohortId && <p><Link to={`/portal/cohorts/${data.cohortId}/units/${unit.id}/evidence`}>← All trainees in this unit</Link></p>}
      <h2>{trainee.name}</h2>
      <p>
        <Link to={`/portal/trainees/${trainee.id}`}>{trainee.admissionNo}</Link> · {unit.name}{" "}
        <small className="portal-muted">{unit.code}</small>
      </p>
      <p className="portal-muted">{summary.accepted} of {summary.needed} required {summary.needed === 1 ? "item" : "items"} accepted</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {data.locked && <p className="portal-notice">{data.locked}</p>}

      <div className="portal-card">
        <h3>Evidence</h3>
        {data.items.length === 0 ? (
          <p className="portal-muted">This unit has no evidence checklist yet. An admin sets it on the programme's page.</p>
        ) : (
          <EvidenceItems traineeId={trainee.id} unitId={unit.id} items={data.items} canUpload={data.canUpload} canDecide={data.canDecide} onChange={load} />
        )}
      </div>

      {(verification || data.canVerify || data.ownWork) && (
        <div className="portal-card">
          <h3>Internal verification</h3>
          {verification && (
            <p>
              <span className={verificationClass[verification.status]}>{verificationName[verification.status]}</span>
              {verification.checkedAt && (
                <span className="portal-muted"> {verification.verifierName ? `${verification.verifierName}, ` : ""}{formatDate(verification.checkedAt)}</span>
              )}
            </p>
          )}
          {verification?.comment && <p className="evidence__comment">“{verification.comment}”</p>}
          {data.ownWork && <p className="portal-muted">You trained or judged this work, so someone else must verify it.</p>}
          {data.canVerify && !signedOff && (
            <>
              <label className="portal-field">
                Comment (needed when sending it back)
                <textarea rows={2} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
              </label>
              {!summary.complete && <p className="portal-muted">It can be signed off once every required item is accepted and nothing is left to check.</p>}
              <div className="portal-form__actions">
                <button type="button" className="portal-button" disabled={saving || !summary.complete} onClick={() => send("PUT", { agreed: true, comment })}>Sign off</button>
                <button type="button" className="portal-button portal-button--light" disabled={saving || !comment.trim()} onClick={() => send("PUT", { agreed: false, comment })}>
                  Send back to the trainer
                </button>
              </div>
            </>
          )}
          {data.canWithdraw && (
            <p className="evidence__actions">
              <button
                type="button"
                className="link-button"
                disabled={saving}
                onClick={() => window.confirm(signedOff ? "Withdraw this sign-off? The evidence can then be changed." : "Take this trainee out of the sample?") && send("DELETE")}
              >
                {signedOff ? "Withdraw the sign-off" : "Take out of the sample"}
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default TraineePortfolio;
