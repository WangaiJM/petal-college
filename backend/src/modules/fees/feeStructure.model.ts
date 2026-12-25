import { Schema, model } from "mongoose";

// One line of a fee structure or invoice, e.g. { name: "Tuition", amount: 5000 }.
export const feeItemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

// What a trainee pays for one term: by programme, year of study and term of a calendar year.
const feeStructureSchema = new Schema(
  {
    programme: { type: Schema.Types.ObjectId, ref: "Programme", required: true },
    year: { type: Number, required: true },
    term: { type: Number, required: true, min: 1, max: 3 },
    yearOfStudy: { type: Number, required: true, min: 1, max: 6 },
    items: { type: [feeItemSchema], default: [] },
  },
  { timestamps: true },
);
feeStructureSchema.index({ programme: 1, year: 1, yearOfStudy: 1, term: 1 }, { unique: true });

export const FeeStructure = model("FeeStructure", feeStructureSchema);
