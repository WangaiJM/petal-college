// Money received in a period, with totals by method.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { FeePaymentRow } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import { amountText, kes, methodName, paymentMethods, receiptUrl } from "./feeOptions";

type Data = { from: string; to: string; payments: FeePaymentRow[] };

const Payments = () => {
  const [data, setData] = useState<Data | null>(null);
  const [from, setFrom] = useState(""); // "" until picked: the server starts with this month
  const [to, setTo] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true; // an answer to an earlier choice must not replace a later one
    api<Data>(`/fees/payments?${new URLSearchParams({ from, to })}`)
      .then((result) => { if (current) { setData(result); setError(""); } })
      .catch((err) => { if (current) setError(errorText(err, "Could not load the payments.")); });
    return () => { current = false; };
  }, [from, to]);

  const payments = data?.payments ?? [];
  const counted = payments.filter((p) => !p.cancelledAt);
  const sum = (list: FeePaymentRow[]) => list.reduce((total, p) => total + p.amount, 0);

  const download = () => {
    const header = ["Date", "Receipt", "Admission no", "Name", "Amount", "Method", "Reference", "Paid by", "Recorded by", "For", "Cancelled because"];
    const lines = payments.map((p) => [p.date, p.receiptNo, p.admissionNo, p.name, p.amount, methodName(p.method), p.reference, p.payer, p.recordedByName, p.applicationId ? "Application fee" : "Fees", p.cancelReason]);
    downloadFile(`payments-${data?.from}-to-${data?.to}.csv`, [header, ...lines].map((line) => line.map(csvValue).join(",")).join("\r\n"), "text/csv");
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Payments</h2>
        <button type="button" className="portal-button portal-button--light" disabled={payments.length === 0} onClick={download}>Download (CSV)</button>
      </div>
      <p className="portal-muted">To record a payment, open the trainee under <Link to="/portal/fees">Fee Balances</Link>.</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {!data ? (
        !error && <p className="portal-muted">Loading payments…</p>
      ) : (
        <>
          <div className="portal-toolbar">
            <label className="fee-filter">From <input type="date" value={from || data.from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="fee-filter">To <input type="date" value={to || data.to} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          <p>
            Received <strong>{kes(sum(counted))}</strong>
            {paymentMethods.map((m) => {
              const total = sum(counted.filter((p) => p.method === m.value));
              return total > 0 && ` · ${m.label} ${kes(total)}`;
            })}
          </p>
          {payments.length === 0 ? (
            <p className="portal-muted">Nothing was received in this period.</p>
          ) : (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead><tr><th>Date</th><th>Trainee</th><th>Amount (KES)</th><th>Method</th><th>Receipt</th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>{formatDate(p.date)}</td>
                      <td><Link to={p.applicationId ? `/portal/applications/${p.applicationId}` : `/portal/fees/trainees/${p.traineeId}`}>{p.name}</Link><br /><small className="portal-muted">{p.admissionNo}{p.applicationId && " · application fee"}</small></td>
                      <td>{p.cancelledAt ? <><s>{amountText(p.amount)}</s> <span className="portal-status portal-status--failed">Cancelled</span></> : amountText(p.amount)}</td>
                      <td>{methodName(p.method)}<br /><small className="portal-muted">{p.reference}</small></td>
                      <td><a href={receiptUrl(p.id)} target="_blank" rel="noreferrer">{p.receiptNo}</a></td>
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

export default Payments;
