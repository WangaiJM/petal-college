import { Schema, model, type Types } from "mongoose";

// picked: in the sample, still to be looked at. agreed: signed off, and the evidence is locked.
// action: the verifier wants something put right first.
export const VERIFICATION_STATUSES = ["picked", "agreed", "action"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

// The internal verifier's check of one trainee's evidence in one unit. Only a sample is checked,
// so most trainees have none.
const verificationSchema = new Schema(
  {
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
    unit: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true },
    status: { type: String, enum: VERIFICATION_STATUSES, required: true },
    comment: { type: String, trim: true },
    verifier: { type: Schema.Types.ObjectId, ref: "User", required: true },
    checkedAt: { type: Date },
  },
  { timestamps: true },
);
verificationSchema.index({ trainee: 1, unit: 1 }, { unique: true });
verificationSchema.index({ unit: 1 });
verificationSchema.index({ cohort: 1 });

export const Verification = model("Verification", verificationSchema);

export type VerificationRecord = {
  _id: Types.ObjectId;
  trainee: Types.ObjectId;
  unit: Types.ObjectId;
  status: VerificationStatus;
  comment?: string;
  verifier: Types.ObjectId;
  checkedAt?: Date;
};

export async function findVerifications(filter: Record<string, unknown>) {
  return (await Verification.find(filter).lean()) as unknown as VerificationRecord[];
}
