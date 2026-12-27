import { Schema, model, type Types } from "mongoose";
import { ApiError } from "../../utils/ApiError.js";
import type { UserDoc } from "../users/user.model.js";

// M-Pesa is left out until the college decides how it will take it.
export const PAYMENT_METHODS = ["cash", "bank", "cheque", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const methodNames: Record<PaymentMethod, string> = { cash: "Cash", bank: "Bank deposit", cheque: "Cheque", other: "Other" };

// Money received for a trainee, or for an application (the application fee). A trainee's payment isn't tied to an invoice: her balance is everything billed minus
// everything paid, so an overpayment carries forward by itself. A payment recorded by mistake is
// cancelled, never deleted, so its receipt number and who did it stay on record.
const paymentSchema = new Schema(
  {
    receiptNo: { type: String, required: true, unique: true }, // e.g. "RCT-00042"
    // Exactly one of these two. An application fee never counts in a trainee's balance.
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee" },
    application: { type: Schema.Types.ObjectId, ref: "Application" },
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
paymentSchema.index({ application: 1 });
paymentSchema.index({ date: 1 });

export const Payment = model("Payment", paymentSchema);

export type PaymentRecord = {
  _id: Types.ObjectId;
  receiptNo: string;
  trainee?: Types.ObjectId;
  application?: Types.ObjectId;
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

// Receipt, application and certificate numbers come from counters, so they never repeat.
const Counter = model("Counter", new Schema({ _id: { type: String, required: true }, seq: { type: Number, default: 0 } }));

export async function nextNumber(name: "receipt" | "application" | "certificate") {
  const counter = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  return String(counter!.seq).padStart(5, "0");
}

// The slip or cheque number as it is saved. Bank deposits and cheques must have one.
export function checkReference(method: PaymentMethod, typed: string) {
  const reference = typed.toUpperCase();
  if (!reference && (method === "bank" || method === "cheque")) {
    throw new ApiError(400, method === "bank" ? "Enter the number on the bank slip." : "Enter the cheque number.");
  }
  return reference;
}

type NewPayment = {
  _id?: Types.ObjectId;
  trainee?: Types.ObjectId;
  application?: Types.ObjectId;
  amount: number;
  method: PaymentMethod;
  reference: string;
  date: string;
  payer?: string;
  note?: string;
};

export async function createPayment(data: NewPayment, recordedBy: UserDoc) {
  return Payment.create({
    ...data,
    receiptNo: `RCT-${await nextNumber("receipt")}`,
    reference: data.reference || undefined,
    payer: data.payer || undefined,
    note: data.note || undefined,
    recordedBy: recordedBy._id,
    recordedByName: `${recordedBy.firstName} ${recordedBy.lastName}`,
  });
}
