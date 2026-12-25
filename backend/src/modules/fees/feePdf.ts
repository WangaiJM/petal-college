// Receipts and fee statements as PDFs.
import { PDF_WIDTH, drawEnd, drawHeading, drawTable, makePdf, pdfDate, pdfText, type PdfCells } from "../../services/pdf.js";
import { balanceText, kes } from "./money.js";
import { methodNames, type PaymentRecord } from "./payment.model.js";
import type { Statement } from "./statement.js";

type Who = Statement["trainee"];
type Applicant = { name: string; number: string; programme: string };
const traineeRows = (t: Who): [string, string][] => [
  ["Trainee", t.name],
  ["Admission no.", t.admissionNo],
  ["Programme", t.programmeName ?? "Not placed yet"],
  ["Cohort", t.cohortName ?? "Not placed yet"],
];

const applicantRows = (a: Applicant): [string, string][] => [
  ["Applicant", a.name],
  ["Application no.", a.number],
  ["Programme", a.programme],
  ["For", "Application fee"],
];

// balance: only for a trainee; the application fee is no part of anyone's balance.
export function receiptPdf(who: Who | Applicant, payment: PaymentRecord, balance?: number) {
  const cancelled = Boolean(payment.cancelledAt);
  const rows: [string, string][] = [
    ["Receipt no.", payment.receiptNo],
    ["Date paid", pdfDate(payment.date)],
    ...("number" in who ? applicantRows(who) : traineeRows(who)),
    ["Amount", kes(payment.amount)],
    ["Method", [methodNames[payment.method], payment.reference].filter(Boolean).join(" ")],
  ];
  if (payment.payer) rows.push(["Paid by", payment.payer]);
  if (!cancelled && balance !== undefined) rows.push([`On ${pdfDate(new Date())}`, balanceText(balance)]);
  return makePdf(`Receipt ${payment.receiptNo}`, [
    {
      footer: `Receipt ${payment.receiptNo}`,
      draw: (doc) => {
        drawHeading(doc, cancelled ? "CANCELLED RECEIPT" : "FEE RECEIPT", rows);
        drawEnd(doc, cancelled ? "This payment was cancelled. This is not proof of payment." : "Thank you.");
      },
    },
  ]);
}

const LINE_COLUMNS = [
  { title: "Date", x: 0, width: 75 },
  { title: "Details", x: 75, width: 210 },
  { title: "Charged", x: 285, width: 75 },
  { title: "Paid", x: 360, width: 75 },
  { title: "Balance", x: 435, width: PDF_WIDTH - 435 },
];
const ITEM_COLUMNS = [
  { title: "Item", x: 0, width: 360 },
  { title: "Amount (KES)", x: 360, width: PDF_WIDTH - 360 },
];
const amount = (value: number) => (value === 0 ? "" : value.toLocaleString("en-KE"));

export function statementPdf(s: Statement) {
  const lines: PdfCells[] = s.lines.map((l) => [
    { text: pdfDate(l.date) },
    { text: pdfText(l.description) },
    { text: amount(l.charge) },
    { text: amount(l.payment) },
    { text: l.balance.toLocaleString("en-KE"), bold: true },
  ]);
  return makePdf(`Fee statement: ${s.trainee.name}`, [
    {
      footer: `${s.trainee.name} (${s.trainee.admissionNo}) · fee statement`,
      draw: (doc) => {
        drawHeading(doc, "FEE STATEMENT", [...traineeRows(s.trainee), ["Charged", kes(s.totals.billed)], ["Paid", kes(s.totals.paid)], ["Now", balanceText(s.totals.balance)]]);
        drawTable(doc, "Charges and payments", LINE_COLUMNS, lines);
        for (const i of s.invoices) {
          const items: PdfCells[] = i.items.map((item) => [{ text: pdfText(item.name) }, { text: item.amount.toLocaleString("en-KE") }]);
          if (i.aidAmount > 0) items.push([{ text: pdfText(`${i.aidName || "Bursary"} (${i.aidPercent}%)`) }, { text: `-${i.aidAmount.toLocaleString("en-KE")}` }]);
          items.push([{ text: "Total", bold: true }, { text: i.total.toLocaleString("en-KE"), bold: true }]);
          drawTable(doc, `Term ${i.term} ${i.year}`, ITEM_COLUMNS, items);
        }
        drawEnd(doc, "A minus balance is credit, used for the next term.");
      },
    },
  ]);
}
