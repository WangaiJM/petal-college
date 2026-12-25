// Records money received for one trainee.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { PaymentMethod } from "../../api/types";
import { toDateInput } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { kes, paymentMethods, referenceLabel } from "./feeOptions";

type Props = { traineeId: string; name: string; canEmail: boolean; onSaved: (message: string, paymentId: string) => void; onCancel: () => void };

const PaymentForm = ({ traineeId, name, canEmail, onSaved, onCancel }: Props) => {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(toDateInput(new Date().toISOString()));
  const [payer, setPayer] = useState("");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState(canEmail);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!window.confirm(`Record ${kes(Number(amount))} for ${name}?`)) return;
    setSaving(true);
    setError("");
    try {
      const body = { traineeId, amount: Number(amount), method, reference, date, payer, note, email };
      const data = await api<{ message: string; id: string }>("/fees/payments", { method: "POST", body });
      onSaved(data.message, data.id);
    } catch (err) {
      setError(errorText(err, "Could not record the payment."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>Record a payment</h3>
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
      <label className="portal-field">
        Paid by, if someone else (optional)
        <input value={payer} onChange={(e) => setPayer(e.target.value)} placeholder="e.g. her sponsor" maxLength={100} />
      </label>
      <label className="portal-field">
        Note for the office (optional)
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </label>
      {canEmail && (
        <label className="portal-field portal-field--inline portal-form__note">
          <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} /> Email the receipt to her and her guardians
        </label>
      )}
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Record payment"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default PaymentForm;
