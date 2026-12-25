// Who has been billed what, paid what, and owes what.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { Cohort, FeeBalance } from "../../api/types";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import { statusNames, statuses } from "../trainees/traineeOptions";
import { amountText, kes } from "./feeOptions";

const FeeBalances = () => {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [cohortId, setCohortId] = useState("");
  const [status, setStatus] = useState("active");
  const [owing, setOwing] = useState(false);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<FeeBalance[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ cohorts: Cohort[] }>("/cohorts").then((data) => setCohorts(data.cohorts)).catch(() => setCohorts([]));
  }, []);
  useEffect(() => {
    let current = true; // an answer to an earlier choice must not replace a later one
    api<{ rows: FeeBalance[] }>(`/fees/balances?${new URLSearchParams({ cohortId, status })}`)
      .then((data) => { if (current) { setRows(data.rows); setError(""); } })
      .catch((err) => { if (current) setError(errorText(err, "Could not load the balances.")); });
    return () => { current = false; };
  }, [cohortId, status]);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (rows ?? []).filter((r) => (!owing || r.balance > 0) && words.every((w) => `${r.name} ${r.admissionNo}`.toLowerCase().includes(w)));
  const sum = (value: (r: FeeBalance) => number) => shown.reduce((total, r) => total + value(r), 0);

  const download = () => {
    const header = ["Admission no", "Name", "Phone", "Cohort", "Status", "Billed", "Paid", "Balance"];
    const lines = shown.map((r) => [r.admissionNo, r.name, r.phone, r.cohortName, statusNames[r.status], r.billed, r.paid, r.balance]);
    downloadFile("fee-balances.csv", [header, ...lines].map((line) => line.map(csvValue).join(",")).join("\r\n"), "text/csv");
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Fee Balances</h2>
        <button type="button" className="portal-button portal-button--light" disabled={shown.length === 0} onClick={download}>Download (CSV)</button>
      </div>
      <div className="portal-toolbar">
        <input type="search" aria-label="Search" placeholder="Name or admission number" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Cohort" value={cohortId} onChange={(e) => setCohortId(e.target.value)}>
          <option value="">All cohorts</option>
          {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="none">Not placed yet</option>
        </select>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {statuses.map((s) => <option key={s} value={s}>{statusNames[s]}</option>)}
          <option value="">Everyone</option>
        </select>
        <label className="fee-filter"><input type="checkbox" checked={owing} onChange={(e) => setOwing(e.target.checked)} /> Only those who owe</label>
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !rows ? (
        <p className="portal-muted">Loading balances…</p>
      ) : shown.length === 0 ? (
        <p className="portal-muted">Nobody matches.</p>
      ) : (
        <>
          <p>
            Billed <strong>{kes(sum((r) => r.billed))}</strong> · Paid <strong>{kes(sum((r) => r.paid))}</strong> · Still owed{" "}
            <strong>{kes(sum((r) => Math.max(r.balance, 0)))}</strong>
            {shown.some((r) => r.balance < 0) && <> · Credit <strong>{kes(sum((r) => Math.max(-r.balance, 0)))}</strong></>}
          </p>
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead><tr><th>Trainee</th><th>Balance</th><th>Billed</th><th>Paid</th><th>Cohort</th><th>Phone</th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td><Link to={`/portal/fees/trainees/${r.id}`}>{r.name}</Link><br /><small className="portal-muted">{r.admissionNo}{r.status !== "active" && ` · ${statusNames[r.status]}`}</small></td>
                    <td>{r.balance > 0 ? <strong className="fee-due">{amountText(r.balance)}</strong> : amountText(r.balance)}</td>
                    <td>{amountText(r.billed)}</td>
                    <td>{amountText(r.paid)}</td>
                    <td>{r.cohortName ?? "–"}</td>
                    <td>{r.phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default FeeBalances;
