// Fee emails: invoices, receipts and reminders. They go to the trainee herself, the college's main
// contact, and to any guardians linked to her.
import { sendEmail } from "../../services/mailer.js";
import type { EmailContent } from "../../services/emailTemplate.js";
import { pdfDate } from "../../services/pdf.js";
import { personName } from "../assessment/markSheet.js";
import { User } from "../users/user.model.js";
import type { InvoiceRecord } from "./invoice.model.js";
import { balanceText, kes } from "./money.js";
import { methodNames, type PaymentRecord } from "./payment.model.js";
import type { FeeTraineeRow } from "./statement.js";

type Recipient = { to: string; firstName: string; isHerself: boolean };

// By trainee id. One email to each address, even if she and her guardian share it.
export async function recipientsOf(trainees: FeeTraineeRow[]) {
  const ids = trainees.flatMap((t) => t.guardians);
  const guardians = await User.find({ _id: { $in: ids }, isActive: true, email: { $exists: true, $ne: "" } } as Record<string, unknown>).select("firstName email").lean();
  const byId = new Map(guardians.map((g) => [String(g._id), g]));
  return new Map(
    trainees.map((t) => {
      const list: Recipient[] = t.email ? [{ to: t.email, firstName: t.firstName, isHerself: true }] : [];
      for (const id of t.guardians) {
        const g = byId.get(String(id));
        if (g?.email && !list.some((r) => r.to === g.email)) list.push({ to: g.email, firstName: g.firstName, isHerself: false });
      }
      return [String(t._id), list];
    }),
  );
}

type Mail = { subject: string; category: string; batch?: string; paragraphs: (r: Recipient, about: string) => EmailContent["paragraphs"] };

async function sendAll(t: FeeTraineeRow, recipients: Recipient[], mail: Mail) {
  for (const r of recipients) {
    await sendEmail({
      to: r.to,
      subject: mail.subject,
      category: mail.category,
      bulk: Boolean(mail.batch),
      batch: mail.batch,
      content: {
        greeting: `Dear ${r.firstName},`,
        paragraphs: mail.paragraphs(r, `${personName(t)} (${t.admissionNo})`),
        button: { label: "See the fee statement", path: "/portal/my-fees" },
      },
    });
  }
  return recipients.length;
}

const howToPay = "Please give the admission number whenever you pay, and keep your receipt.";

export function emailInvoice(t: FeeTraineeRow, recipients: Recipient[], invoice: InvoiceRecord, balance: number, batch?: string) {
  const lines: [string, string][] = invoice.items.map((i) => [i.name, kes(i.amount)]);
  if (invoice.aidAmount > 0) lines.push([`${invoice.aidName || "Bursary"} (${invoice.aidPercent}%)`, `- ${kes(invoice.aidAmount)}`]);
  lines.push([`Total for Term ${invoice.term}`, kes(invoice.total)]);
  return sendAll(t, recipients, {
    subject: `Term ${invoice.term} ${invoice.year} fees: ${personName(t)}`,
    category: "fee-invoice",
    batch,
    paragraphs: (_r, about) => [`Here are the fees for ${about} for Term ${invoice.term} ${invoice.year}.`, lines, `${balanceText(balance)}\nThis counts any earlier balance and payments.`, howToPay],
  });
}

export function emailReceipt(t: FeeTraineeRow, recipients: Recipient[], payment: PaymentRecord, balance: number) {
  return sendAll(t, recipients, {
    subject: `Fee receipt ${payment.receiptNo}: ${personName(t)}`,
    category: "fee-receipt",
    paragraphs: (_r, about) => [
      `We have received a fee payment for ${about}. Thank you.`,
      [
        ["Receipt number", payment.receiptNo],
        ["Amount", kes(payment.amount)],
        ["Method", [methodNames[payment.method], payment.reference].filter(Boolean).join(" ")],
        ["Date", pdfDate(payment.date)],
      ],
      balanceText(balance),
    ],
  });
}

export function emailReminder(t: FeeTraineeRow, recipients: Recipient[], balance: number, batch: string) {
  return sendAll(t, recipients, {
    subject: `Fee reminder: ${personName(t)}`,
    category: "fee-reminder",
    batch,
    paragraphs: (r, about) => [
      `This is a friendly reminder that ${r.isHerself ? "you have" : `${about} has`} a fee balance of ${kes(balance)} at Petal Ladies VTC.`,
      `${howToPay} If you paid in the last few days, thank you, and please ignore this reminder.`,
    ],
  });
}
