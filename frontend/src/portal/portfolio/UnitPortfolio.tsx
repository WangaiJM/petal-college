// Staff: the evidence of a whole cohort in one unit. The internal verifier picks the sample here.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { UnitPortfolioData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { missingText, verificationClass, verificationName } from "./portfolioOptions";

const UnitPortfolio = () => {
  const { id, unitId } = useParams();
  const path = `/portfolio/cohorts/${id}/units/${unitId}`;
  const [data, setData] = useState<UnitPortfolioData | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => setData(await api<UnitPortfolioData>(path)), [path]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the evidence.")));
  }, [load]);

  const pickSample = async () => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      setMessage((await api<{ message: string }>(`${path}/sample`, { method: "POST" })).message);
      await load();
    } catch (err) {
      setError(errorText(err, "Could not pick the sample."));
    } finally {
      setSaving(false);
    }
  };

  const back = <p><Link to={`/portal/cohorts/${id}`}>← {data?.cohortName ?? "Cohort"}</Link></p>;
  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>Evidence{data && `: ${data.unit.name}`}</h2>
        {data?.canPick && data.trainees.length > 0 && data.itemCount > 0 && (
          <button type="button" className="portal-button" disabled={saving} onClick={pickSample}>Pick a sample ({data.samplePercent}%)</button>
        )}
      </div>
      {data && <p className="portal-muted">{data.unit.code} · {data.cohortName}</p>}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!data ? (
        !error && <p className="portal-muted">Loading evidence…</p>
      ) : data.itemCount === 0 ? (
        <p className="portal-notice">This unit has no evidence checklist yet. An admin sets it on the programme's page.</p>
      ) : data.trainees.length === 0 ? (
        <p className="portal-muted">This cohort has no trainees yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Trainee</th><th>Accepted</th><th>To check</th><th>Not accepted yet</th><th>Verification</th></tr></thead>
            <tbody>
              {data.trainees.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link to={`/portal/trainees/${t.id}/units/${data.unit.id}/evidence`}>{t.name}</Link>
                    <br />
                    <small className="portal-muted">{t.admissionNo}{t.hasLeft && " · has left"}</small>
                  </td>
                  <td>{t.accepted} of {t.needed}</td>
                  <td>{t.waiting > 0 ? <strong>{t.waiting}</strong> : <span className="portal-muted">–</span>}</td>
                  <td>{t.complete ? <span className="portal-status portal-status--live">Complete</span> : missingText(t)}</td>
                  <td>{t.verification && <span className={verificationClass[t.verification]}>{verificationName[t.verification]}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default UnitPortfolio;
