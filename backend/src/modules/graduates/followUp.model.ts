import { Schema, model, type Types } from "mongoose";

export const SITUATIONS = ["employed", "self-employed", "studying", "looking", "not-looking", "not-reached"] as const;
export type Situation = (typeof SITUATIONS)[number];

// What a graduate told the college on one day about what she does now. Each time is a new entry, so
// how she got on over the years is kept.
const followUpSchema = new Schema(
  {
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true, index: true },
    date: { type: String, required: true },
    situation: { type: String, enum: SITUATIONS, required: true },
    place: { type: String, trim: true }, // where she works or studies
    work: { type: String, trim: true }, // what she does there
    related: { type: String, enum: ["yes", "no"] }, // does it use what she learned here?
    note: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const FollowUp = model("GraduateFollowUp", followUpSchema);

export type FollowUpRecord = {
  _id: Types.ObjectId;
  trainee: Types.ObjectId;
  date: string;
  situation: Situation;
  place?: string;
  work?: string;
  related?: "yes" | "no";
  note?: string;
  recordedBy?: Types.ObjectId;
};

// Latest first.
export async function findFollowUps(filter: Record<string, unknown>) {
  return (await FollowUp.find(filter).sort({ date: -1, createdAt: -1 }).lean()) as unknown as FollowUpRecord[];
}
