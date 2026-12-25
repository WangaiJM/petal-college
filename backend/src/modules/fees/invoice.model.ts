import { Schema, model, type Types } from "mongoose";
import { feeItemSchema } from "./feeStructure.model.js";
import type { FeeItem } from "./money.js";

// What one trainee is billed for one term. The items are a copy of the fee structure's, so changing
// the structure later doesn't change it. They can be edited, e.g. to add a trip or an old balance.
const invoiceSchema = new Schema(
  {
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true }, // hers when she was billed
    year: { type: Number, required: true },
    term: { type: Number, required: true, min: 1, max: 3 },
    yearOfStudy: { type: Number, required: true },
    items: { type: [feeItemSchema], default: [] },
    aidPercent: { type: Number, min: 0, max: 100, default: 0 },
    aidName: { type: String, trim: true }, // e.g. "County bursary"
    aidAmount: { type: Number, default: 0 }, // taken off the items' sum
    total: { type: Number, required: true }, // what she owes for the term
    note: { type: String, trim: true },
    emailedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);
invoiceSchema.index({ trainee: 1, year: 1, term: 1 }, { unique: true }); // one a term
invoiceSchema.index({ cohort: 1 });

export const Invoice = model("Invoice", invoiceSchema);

// An invoice after .lean(), written by hand because Mongoose's own types are heavy.
export type InvoiceRecord = {
  _id: Types.ObjectId;
  trainee: Types.ObjectId;
  year: number;
  term: number;
  yearOfStudy: number;
  items: FeeItem[];
  aidPercent: number;
  aidName?: string;
  aidAmount: number;
  total: number;
  note?: string;
  emailedAt?: Date;
  createdAt: Date;
};
