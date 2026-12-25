import { Schema, model, type Types } from "mongoose";

// M-Pesa is left out until the college decides how it will take it.
export const PAYMENT_METHODS = ["cash", "bank", "cheque", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const methodNames: Record<PaymentMethod, string> = { cash: "Cash", bank: "Bank deposit", cheque: "Cheque", other: "Other" };

// Money received for a trainee. It isn't tied to an invoice: her balance is everything billed minus
// everything paid, so an overpayment carries forward by itself. A payment recorded by mistake is
// cancelled, never deleted, so its receipt number and who did it stay on record.
const paymentSchema = new Schema(
  {
    receiptNo: { type: String, required: true, unique: true }, // e.g. "RCT-00042"
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    reference: { type: String, trim: true, uppercase: true }, // bank slip or cheque number
    date: { type: String, required: true }, // the day it was paid, YYYY-MM-DD
    payer: { type: String, trim: true }, // if someone else paid, e.g. a sponsor
    note: { type: String, trim: true }, // for the office only
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
    recordedByName: { type: String }, // kept in case the account is deleted
    cancelledAt: { type: Date },
    cancelledBy: { type: Schema.Types.ObjectId, ref: "User" },
    cancelledByName: { type: String },
    cancelReason: { type: String, trim: true },
  },
  { timestamps: true },
);
paymentSchema.index({ trainee: 1, date: 1 });
paymentSchema.index({ date: 1 });

export const Payment = model("Payment", paymentSchema);

export type PaymentRecord = {
  _id: Types.ObjectId;
  receiptNo: string;
  trainee: Types.ObjectId;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  date: string;
  payer?: string;
  note?: string;
  recordedBy?: Types.ObjectId;
  recordedByName?: string;
  cancelledAt?: Date;
  cancelledBy?: Types.ObjectId;
  cancelledByName?: string;
  cancelReason?: string;
};

// Receipt numbers come from a counter, so they never repeat.
const Counter = model("Counter", new Schema({ _id: { type: String, required: true }, seq: { type: Number, default: 0 } }));

export async function nextReceiptNo() {
  const counter = await Counter.findOneAndUpdate({ _id: "receipt" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  return `RCT-${String(counter!.seq).padStart(5, "0")}`;
}
