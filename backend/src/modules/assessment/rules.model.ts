import { Schema, model } from "mongoose";
import type { Rules } from "./outcome.js";

// The college's assessment rules: one record, made when an admin first saves the Assessment Rules page.
const rulesSchema = new Schema(
  {
    passMark: { type: Number, min: 1, max: 100, required: true },
    minPractical: { type: Number, min: 0, max: 100, required: true },
    bands: { type: [{ _id: false, name: { type: String, required: true, trim: true }, min: { type: Number, required: true } }], default: [] },
  },
  { timestamps: true },
);

export const AssessmentRules = model("AssessmentRules", rulesSchema);

// Placeholders, NOT confirmed by CDACC. Results can't be released until an admin has checked and
// saved the rules (`confirmed`).
export const PLACEHOLDER: Rules = { passMark: 50, minPractical: 50, bands: [] };

export async function loadRules(): Promise<{ rules: Rules; confirmed: boolean }> {
  const saved = await AssessmentRules.findOne().lean();
  if (!saved) return { rules: PLACEHOLDER, confirmed: false };
  const bands = saved.bands.map((b) => ({ name: b.name, min: b.min }));
  return { rules: { passMark: saved.passMark, minPractical: saved.minPractical, bands }, confirmed: true };
}
