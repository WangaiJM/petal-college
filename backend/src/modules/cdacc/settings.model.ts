import { Schema, model } from "mongoose";
import { DETAIL_KEYS, type Checks } from "./readiness.js";

// What a trainee needs before she counts as ready to register. One record for the whole college.
// The starting values are a guess: CDACC's own list is not confirmed.
const registrationChecksSchema = new Schema(
  {
    details: { type: [{ type: String, enum: DETAIL_KEYS }], default: ["dateOfBirth", "idNumber", "phone"] },
    competent: { type: Boolean, default: true },
    portfolio: { type: Boolean, default: true },
    fees: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const RegistrationChecks = model("RegistrationChecks", registrationChecksSchema);

export async function loadChecks(): Promise<Checks> {
  const saved = (await RegistrationChecks.findOne()) ?? new RegistrationChecks();
  return { details: [...saved.details] as Checks["details"], competent: saved.competent, portfolio: saved.portfolio, fees: saved.fees };
}
