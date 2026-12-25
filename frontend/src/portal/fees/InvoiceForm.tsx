// Changes one trainee's invoice, e.g. to add a trip or a balance from before the portal.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { FeeInvoice } from "../../api/types";
import { errorText } from "../../utils/errors";
import FeeItemsEditor from "./FeeItemsEditor";
import { toEdits, toItems } from "./feeOptions";

type Props = { invoice: FeeInvoice; onSaved: (message: string) => void; onCancel: () => void };

const InvoiceForm = ({ invoice, onSaved, onCancel }: Props) => {
  const [edits, setEdits] = useState(toEdits(invoice.items));
  const [aidPercent, setAidPercent] = useState(String(invoice.aidPercent));
  const [aidName, setAidName] = useState(invoice.aidName ?? "");
  const [note, setNote] = useState(invoice.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = { items: toItems(edits), aidPercent: Number(aidPercent), aidName, note };
      onSaved((await api<{ message: string }>(`/fees/invoices/${invoice.id}`, { method: "PUT", body })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the invoice."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-form portal-form--grid" onSubmit={handleSubmit}>
      <FeeItemsEditor items={edits} onChange={setEdits} />
      <label className="portal-field">
        Share covered by a bursary or sponsor (%)
        <input type="number" min={0} max={100} step="any" value={aidPercent} onChange={(e) => setAidPercent(e.target.value)} required />
      </label>
      <label className="portal-field">
        Name of the bursary or sponsor
        <input value={aidName} onChange={(e) => setAidName(e.target.value)} maxLength={80} />
      </label>
      <label className="portal-field">
        Note for the office (optional)
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </label>
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save invoice"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default InvoiceForm;
