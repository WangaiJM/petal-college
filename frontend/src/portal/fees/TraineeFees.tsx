// One trainee's fees, for the bursar: payments, invoices, bursary and statement.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { BillingResult, FeeInvoice, FeePayment, FeeStatement } from "../../api/types";
import { formatDate, formatDateTime } from "../../utils/date";
import { errorText } from "../../utils/errors";
import AidForm from "./AidForm";
import InvoiceForm from "./InvoiceForm";
import InvoiceItems from "./InvoiceItems";
import PaymentForm from "./PaymentForm";
import StatementTable from "./StatementTable";
import { balanceText, feeYears, kes, methodName, receiptUrl, statementUrl, termNow, terms, yearNow } from "./feeOptions";

const TraineeFees = () => {
  const { id } = useParams();
  const [data, setData] = useState<(FeeStatement & { emails: number }) | null>(null);
  const [form, setForm] = useState(""); // "payment", "aid" or the id of the invoice being edited
  const [term, setTerm] = useState(termNow());
  const [year, setYear] = useState(yearNow());
  const [lastPayment, setLastPayment] = useState(""); // to offer its receipt
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<FeeStatement & { emails: number }>(`/fees/trainees/${id}`)), [id]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load her fees.")));
  }, [load]);

  const open = (name: string) => {
    setForm(name);
    setMessage("");
    setError("");
    setLastPayment("");
  };

  const done = async (doneMessage: string, paymentId = "") => {
    setForm("");
    setError("");
    await load().catch((err) => setError(errorText(err, "Saved, but the page could not be reloaded.")));
    setMessage(doneMessage);
    setLastPayment(paymentId);
  };

  // For the buttons that act at once.
  const act = async (action: () => Promise<{ message: string }>) => {
    setBusy(true);
    open("");
    try {
      await done((await action()).message);
    } catch (err) {
      setError(errorText(err, "Could not do that."));
    } finally {
      setBusy(false);
    }
  };

  const bill = () =>
    act(async () => {
      const result = await api<BillingResult>("/fees/invoices/bill", { method: "POST", body: { year, term, traineeId: id, email: false, dryRun: false } });
      const [row] = result.rows;
      if (row.action !== "create") throw new Error(`${row.message}.`);
      return { message: `Billed ${kes(row.total ?? 0)} for Term ${term} ${year}.` };
    });

  const cancelPayment = (payment: FeePayment) => {
    const reason = window.prompt(`Cancel receipt ${payment.receiptNo} for ${kes(payment.amount)}? It stays on record, marked as cancelled. Why?`);
    if (reason) act(() => api(`/fees/payments/${payment.id}/cancel`, { method: "POST", body: { reason } }));
  };

  const deleteInvoice = (invoice: FeeInvoice) => {
    if (window.confirm(`Delete the Term ${invoice.term} ${invoice.year} invoice for ${kes(invoice.total)}? Her payments stay, as credit.`)) act(() => api(`/fees/invoices/${invoice.id}`, { method: "DELETE" }));
  };

  const back = <p><Link to="/portal/fees">← Fee balances</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading fees…</p>}
      </div>
    );
  }

  const { trainee, totals } = data;
  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>Fees: {trainee.name}</h2>
        {form !== "payment" && <button type="button" className="portal-button" onClick={() => open("payment")}>Record a payment</button>}
      </div>
      <p className="portal-muted">
        {[trainee.admissionNo, trainee.programmeName, trainee.cohortName ?? "Not placed yet"].filter(Boolean).join(" · ")} · <Link to={`/portal/trainees/${trainee.id}`}>Her record</Link>
      </p>
      <p>
        <strong className={totals.balance > 0 ? "fee-due" : undefined}>{balanceText(totals.balance)}</strong> · Billed {kes(totals.billed)} · Paid {kes(totals.paid)}
      </p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && (
        <p className="portal-success" role="status">
          {message} {lastPayment && <a href={receiptUrl(lastPayment)} target="_blank" rel="noreferrer">Print the receipt</a>}
        </p>
      )}
      {form === "payment" && <PaymentForm traineeId={trainee.id} name={trainee.name} canEmail={data.emails > 0} onSaved={done} onCancel={() => open("")} />}

      <section className="portal-card">
        <h3>Statement</h3>
        {data.lines.length > 0 && <p><a href={statementUrl(trainee.id)} target="_blank" rel="noreferrer">Statement (PDF)</a></p>}
        <StatementTable lines={data.lines} />
      </section>

      <section className="portal-card">
        <h3>Invoices</h3>
        <ul className="fee-list">
          {data.invoices.map((invoice) => (
            <li key={invoice.id}>
              <strong>Term {invoice.term} {invoice.year}</strong> · Year {invoice.yearOfStudy} · {kes(invoice.total)}
              {form !== invoice.id && <button type="button" className="link-button" disabled={busy} onClick={() => open(invoice.id)}>Edit</button>}
              {data.emails > 0 && invoice.canEmail && (
                <button type="button" className="link-button" disabled={busy} onClick={() => act(() => api(`/fees/invoices/${invoice.id}/email`, { method: "POST" }))}>Email it</button>
              )}
              <button type="button" className="link-button" disabled={busy} onClick={() => deleteInvoice(invoice)}>Delete</button>
              <br />
              <small className="portal-muted">
                Billed {formatDate(invoice.date)}{invoice.emailedAt && ` · Emailed ${formatDateTime(invoice.emailedAt)}`}{invoice.note && ` · ${invoice.note}`}
              </small>
              {form === invoice.id ? <InvoiceForm invoice={invoice} onSaved={done} onCancel={() => open("")} /> : <InvoiceItems invoice={invoice} />}
            </li>
          ))}
        </ul>
        <div className="portal-toolbar">
          <select aria-label="Term to bill" value={term} onChange={(e) => setTerm(Number(e.target.value))}>
            {terms.map((t) => <option key={t} value={t}>Term {t}</option>)}
          </select>
          <select aria-label="Year to bill" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {feeYears().map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button type="button" className="portal-button portal-button--light" disabled={busy} onClick={bill}>Bill her for this term</button>
        </div>
      </section>

      <section className="portal-card">
        <h3>Payments</h3>
        {data.payments.length === 0 && <p className="portal-muted">No payments yet.</p>}
        <ul className="fee-list">
          {data.payments.map((p) => (
            <li key={p.id}>
              <strong>{kes(p.amount)}</strong> · {[methodName(p.method), p.reference].filter(Boolean).join(" ")} · {formatDate(p.date)}{" "}
              {p.cancelledAt && <span className="portal-status portal-status--failed">Cancelled</span>}
              <a className="fee-list__link" href={receiptUrl(p.id)} target="_blank" rel="noreferrer">Receipt {p.receiptNo}</a>
              {!p.cancelledAt && <button type="button" className="link-button" disabled={busy} onClick={() => cancelPayment(p)}>Cancel it</button>}
              <br />
              <small className="portal-muted">
                {[p.recordedByName && `Recorded by ${p.recordedByName}`, p.payer && `Paid by ${p.payer}`, p.note].filter(Boolean).join(" · ")}
                {p.cancelledAt && ` · Cancelled ${formatDateTime(p.cancelledAt)}${p.cancelledByName ? ` by ${p.cancelledByName}` : ""}: ${p.cancelReason}`}
              </small>
            </li>
          ))}
        </ul>
      </section>

      <section className="portal-card">
        <h3>Bursary or sponsor</h3>
        {form === "aid" ? (
          <AidForm trainee={trainee} onSaved={done} onCancel={() => open("")} />
        ) : (
          <p>
            {trainee.aidPercent > 0 ? `${trainee.aidName || "A bursary"} covers ${trainee.aidPercent}% of her fees.` : "None."}
            <button type="button" className="link-button" onClick={() => open("aid")}>Change</button>
          </p>
        )}
      </section>
    </div>
  );
};

export default TraineeFees;
