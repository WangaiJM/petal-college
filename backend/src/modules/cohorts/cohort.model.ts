import { Schema, model } from "mongoose";

// The college admits in January, May and September.
export const INTAKE_MONTHS = [1, 5, 9] as const;
const MONTH_NAMES: Record<number, string> = { 1: "Jan", 5: "May", 9: "Sept" };

// The trainees who joined one programme in one intake, e.g. ICT6 of January 2027.
// A big intake can be split into groups (A, B).
const cohortSchema = new Schema(
  {
    programme: { type: Schema.Types.ObjectId, ref: "Programme", required: true },
    intakeMonth: { type: Number, min: 1, max: 12, required: true }, // one of INTAKE_MONTHS
    intakeYear: { type: Number, required: true },
    group: { type: String, trim: true, uppercase: true, default: "" },
    currentModule: { type: Number, min: 1, required: true },
    yearOfStudy: { type: Number, min: 1, required: true },
    // The staff member who looks after the cohort.
    coordinator: { type: Schema.Types.ObjectId, ref: "User" },
    // The internal verifier: signs off a sample of the trainees' evidence (see modules/portfolio).
    verifier: { type: Schema.Types.ObjectId, ref: "User" },
    isActive: { type: Boolean, default: true }, // false once the cohort has finished
  },
  { timestamps: true },
);

cohortSchema.index({ programme: 1, intakeYear: 1, intakeMonth: 1, group: 1 }, { unique: true });

export const Cohort = model("Cohort", cohortSchema);

// The name shown on screen, e.g. "ICT6 Jan 2027 A".
export function cohortName(cohort: { intakeMonth: number; intakeYear: number; group?: string | null }, code: string) {
  return [code, MONTH_NAMES[cohort.intakeMonth], cohort.intakeYear, cohort.group].filter(Boolean).join(" ");
}
