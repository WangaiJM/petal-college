// What an invoice is made up of.
import type { FeeInvoice } from "../../api/types";
import { amountText } from "./feeOptions";

type Props = { invoice: FeeInvoice };

const InvoiceItems = ({ invoice }: Props) => (
  <ul className="fee-lines">
    {invoice.items.map((item, i) => <li key={i}><span>{item.name}</span><span>{amountText(item.amount)}</span></li>)}
    {invoice.aidAmount > 0 && <li><span>{invoice.aidName || "Bursary"} ({invoice.aidPercent}%)</span><span>-{amountText(invoice.aidAmount)}</span></li>}
    <li><strong>Total</strong><strong>{amountText(invoice.total)}</strong></li>
  </ul>
);

export default InvoiceItems;
