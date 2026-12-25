// The application fee: recording it, its receipt, and cancelling one recorded by mistake.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { ApplicationDetail, PaymentMethod } from "../../api/types";
import { formatDate, toDateInput } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { kes, paymentMethods, receiptUrl, referenceLabel } from "../fees/feeOptions";

type Props = { application: ApplicationDetail; onDone: (message: string) => Promise<void> };

const ApplicationFee = ({ application: a, onDone }: Props) => {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(a.feeAmount || ""));
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(toDateInput(new Date().toISOString()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (path: string, body: unknown) => {
    setBusy(true);
    setError("");
    try {
      const { message } = await api<{ message: string }>(path, { method: "POST", body });
      setOpen(false);
      await onDone(message);
    } catch (err) {
      setError(errorText(err, "Could not save it."));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(`/applications/${a.id}/fee`, { amount: Number(amount), method, reference, date });
  };
  const cancel = () => {
    const reason = window.prompt(`Cancel receipt ${a.fee?.receiptNo}? It stays on record, marked as cancelled. Why?`);
    if (reason) run(`/fees/payments/${a.fee?.id}/cancel`, { reason });
  };

  return (
    <section className="portal-card">
      <h3>Application fee</h3>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {a.fee ? (
        <p>
          {kes(a.fee.amount)} · {[a.fee.methodName, a.fee.reference].filter(Boolean).join(" ")} · {formatDate(a.fee.date)}{" "}
          <a href={receiptUrl(a.fee.id)} target="_blank" rel="noreferrer">Receipt {a.fee.receiptNo}</a>
          <button type="button" className="link-button" disabled={busy} onClick={cancel}>Cancel it</button>
          {a.fee.recordedByName && <><br /><small className="portal-muted">Recorded by {a.fee.recordedByName}</small></>}
        </p>
      ) : !open ? (
        <p>
          {a.feeAmount > 0 ? `${kes(a.feeAmount)}, not paid.` : "There is no application fee."}
          {a.feeAmount > 0 && <button type="button" className="link-button" onClick={() => setOpen(true)}>Record the fee</button>}
        </p>
      ) : (
        <form className="portal-form portal-form--grid" onSubmit={handleSubmit}>
          <label className="portal-field">
            Amount (KES)
            <input type="number" min={1} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </label>
          <label className="portal-field">
            Method
            <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              {paymentMethods.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </label>
          <label className="portal-field">
            {referenceLabel[method]}
            <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={40} required={method === "bank" || method === "cheque"} />
          </label>
          <label className="portal-field">
            Day it was paid
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <div className="portal-form__actions">
            <button className="portal-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save the fee"}</button>
            <button className="portal-button portal-button--light" type="button" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
};

export default ApplicationFee;
