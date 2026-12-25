import { Schema, model, type Types } from "mongoose";

// CDACC's own words for a result. Absent: she was registered and did not sit it.
export const OFFICIAL_OUTCOMES = ["competent", "not-yet-competent", "absent"] as const;
export type OfficialOutcome = (typeof OFFICIAL_OUTCOMES)[number];

// One trainee registered for one unit in one series, and the official result CDACC gave her.
// Nothing here changes the college's own results (assessment/attempt.model.ts), or the other way
// round. When she sits a unit again it is a new entry in a later series, so every result is kept.
const entrySchema = new Schema(
  {
    series: { type: Schema.Types.ObjectId, ref: "Series", required: true },
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
    unit: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true }, // hers when she was added
    registeredOn: { type: String }, // set once she has been entered in CDACC's portal
    outcome: { type: String, enum: OFFICIAL_OUTCOMES },
    grade: { type: String, trim: true }, // only if CDACC gave one, as written
    resultOn: { type: String },
  },
  { timestamps: true },
);
entrySchema.index({ series: 1, trainee: 1, unit: 1 }, { unique: true });
entrySchema.index({ trainee: 1 });
entrySchema.index({ unit: 1 });
entrySchema.index({ cohort: 1 });

export const Entry = model("CdaccEntry", entrySchema);

// An entry after .lean(), written by hand because Mongoose's own types are heavy.
export type EntryRecord = {
  _id: Types.ObjectId;
  series: Types.ObjectId;
  trainee: Types.ObjectId;
  unit: Types.ObjectId;
  cohort: Types.ObjectId;
  registeredOn?: string;
  outcome?: OfficialOutcome;
  grade?: string;
  resultOn?: string;
};

export async function findEntries(filter: Record<string, unknown>) {
  return (await Entry.find(filter).sort({ createdAt: 1 }).lean()) as unknown as EntryRecord[];
}
