import { Schema, model, type Types } from "mongoose";
import type { Mark, Result } from "./outcome.js";

// One trainee's sitting of one unit. Number 1 is the first assessment; each reassessment is a new
// attempt, so an earlier one is never overwritten. These are the college's own results: official
// CDACC results are kept separately.
const attemptSchema = new Schema(
  {
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
    unit: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true }, // hers when it was marked
    number: { type: Number, min: 1, required: true },
    // `item` is the id of one of the unit's assessment items.
    marks: {
      type: [{ _id: false, item: { type: Schema.Types.ObjectId, required: true }, score: { type: Number }, absent: { type: Boolean } }],
      default: [],
    },
    comment: { type: String, trim: true },
    enteredBy: { type: Schema.Types.ObjectId, ref: "User" },
    // Set together when an admin releases it. Only then can the trainee see it, and from then on
    // the marks can't be changed unless an admin reopens it.
    releasedAt: { type: Date },
    result: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);
attemptSchema.index({ trainee: 1, unit: 1, number: 1 }, { unique: true });
attemptSchema.index({ unit: 1 });
attemptSchema.index({ cohort: 1 });
attemptSchema.index({ releasedAt: 1 });

export const Attempt = model("Attempt", attemptSchema);

// An attempt after .lean(), written by hand because Mongoose's own types are heavy.
export type AttemptRecord = {
  _id: Types.ObjectId;
  trainee: Types.ObjectId;
  unit: Types.ObjectId;
  cohort: Types.ObjectId;
  number: number;
  marks: { item: Types.ObjectId; score?: number | null; absent?: boolean | null }[];
  comment?: string;
  releasedAt?: Date;
  result?: Result;
  updatedAt: Date;
};

export async function findAttempts(filter: Record<string, unknown>) {
  return (await Attempt.find(filter).sort({ number: 1 }).lean()) as unknown as AttemptRecord[];
}

// An attempt's marks by item id.
export function marksOf(attempt: AttemptRecord | undefined) {
  return new Map<string, Mark>(
    (attempt?.marks ?? []).map((m) => [String(m.item), { score: m.score ?? undefined, absent: m.absent || undefined }]),
  );
}
