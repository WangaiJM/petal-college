// Bills a term: first shows what would happen, then makes the invoices.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { BillingResult, Cohort } from "../../api/types";
import { errorText } from "../../utils/errors";
import { amountText, feeYears, kes, termNow, terms, yearNow } from "./feeOptions";

const BillTrainees = () => {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [year, setYear] = useState(yearNow());
  const [term, setTerm] = useState(termNow());
  const [cohortId, setCohortId] = useState("");
  const [email, setEmail] = useState(true);
  const [result, setResult] = useState<BillingResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ cohorts: Cohort[] }>("/cohorts")
      .then((data) => setCohorts(data.cohorts.filter((c) => c.isActive)))
      .catch((err) => setError(errorText(err, "Could not load the cohorts.")));
  }, []);

  const bill = async (dryRun: boolean) => {
    if (!dryRun && !window.confirm(`Bill ${result?.summary.create} for Term ${term} ${year}, ${kes(result?.summary.total ?? 0)} in all?`)) return;
    setBusy(true);
    setError("");
    try {
      setResult(await api<BillingResult>("/fees/invoices/bill", { method: "POST", body: { year, term, cohortId: cohortId || undefined, email, dryRun } }));
    } catch (err) {
      setError(errorText(err, "Could not bill them."));
    } finally {
      setBusy(false);
    }
  };

  const sum = result?.summary;
  const actionNames = { create: result?.dryRun ? "To bill" : "Billed", skip: "Left out", missing: "No fees set" };
  return (
    <div>
      <div className="portal-heading">
        <h2>Bill a Term</h2>
      </div>
      <p className="portal-muted">Makes one invoice for each active trainee. Whoever is already billed for the term is left out, so it is safe to do again for latecomers.</p>
      <div className="portal-toolbar">
        <select aria-label="Year" value={year} onChange={(e) => { setYear(Number(e.target.value)); setResult(null); }}>
          {feeYears().map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select aria-label="Term" value={term} onChange={(e) => { setTerm(Number(e.target.value)); setResult(null); }}>
          {terms.map((t) => <option key={t} value={t}>Term {t}</option>)}
        </select>
        <select aria-label="Cohort" value={cohortId} onChange={(e) => { setCohortId(e.target.value); setResult(null); }}>
          <option value="">All running cohorts</option>
          {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button type="button" className="portal-button" disabled={busy} onClick={() => bill(true)}>Preview</button>
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {busy && <p className="portal-muted">Working…</p>}
      {result && sum && (
        <>
          <p className={result.dryRun ? "portal-notice" : "portal-success"} role="status">
            {result.dryRun ? `${sum.create} to bill, ${kes(sum.total)} in all.` : `${sum.create} billed, ${kes(sum.total)} in all. ${sum.emails} ${sum.emails === 1 ? "email" : "emails"} on the way.`}
            {sum.skip > 0 && ` ${sum.skip} left out.`}
            {sum.missing > 0 && <> {sum.missing} can't be billed: <Link to="/portal/fees/structures">set their fees</Link>.</>}
          </p>
          {result.dryRun && sum.create > 0 && (
            <div className="cdacc-actions">
              <label><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} /> Email the invoices to trainees and guardians</label>
              <button type="button" className="portal-button" disabled={busy} onClick={() => bill(false)}>Bill {sum.create}</button>
            </div>
          )}
          {result.rows.length > 0 && (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead><tr><th>Trainee</th><th>Cohort</th><th>Result</th><th>Amount (KES)</th></tr></thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.id}>
                      <td><Link to={`/portal/fees/trainees/${r.id}`}>{r.name}</Link><br /><small className="portal-muted">{r.admissionNo}</small></td>
                      <td>{r.cohortName}</td>
                      <td>{actionNames[r.action]}{r.message && <><br /><small className="portal-muted">{r.message}</small></>}</td>
                      <td>{r.total === undefined ? "–" : amountText(r.total)}</td>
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

export default BillTrainees;
