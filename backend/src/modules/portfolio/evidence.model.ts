import { Schema, model, type Types } from "mongoose";

// waiting: the trainer has not looked at it yet. returned: not good enough, with a comment saying why.
export const EVIDENCE_STATUSES = ["waiting", "accepted", "returned"] as const;
export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number];

export const EVIDENCE_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
// The browser shrinks photos to about 200 KB first. Keep in step with portfolioOptions.ts in the frontend.
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export const MAX_FILES_PER_ITEM = 5;

// One photo or PDF a trainee gives as evidence for one item on a unit's checklist.
const evidenceSchema = new Schema(
  {
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
    unit: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true }, // hers when it was uploaded
    item: { type: Schema.Types.ObjectId, required: true }, // on the unit's checklist
    name: { type: String, required: true, trim: true },
    mimeType: { type: String, enum: EVIDENCE_TYPES, required: true },
    size: { type: Number, required: true },
    status: { type: String, enum: EVIDENCE_STATUSES, required: true },
    comment: { type: String, trim: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    decidedBy: { type: Schema.Types.ObjectId, ref: "User" }, // who accepted or returned it
  },
  { timestamps: true },
);
evidenceSchema.index({ trainee: 1, unit: 1 });
evidenceSchema.index({ unit: 1 });
evidenceSchema.index({ cohort: 1 });
evidenceSchema.index({ status: 1 });

export const Evidence = model("Evidence", evidenceSchema);

// The file itself, under the same id. Kept apart so that lists don't read every photo from the disk.
const evidenceFileSchema = new Schema({ data: { type: Buffer, required: true } });
export const EvidenceFile = model("EvidenceFile", evidenceFileSchema);

// Evidence after .lean(), written by hand because Mongoose's own types are heavy.
export type EvidenceRecord = {
  _id: Types.ObjectId;
  trainee: Types.ObjectId;
  unit: Types.ObjectId;
  item: Types.ObjectId;
  name: string;
  mimeType: string;
  size: number;
  status: EvidenceStatus;
  comment?: string;
  uploadedBy: Types.ObjectId;
  decidedBy?: Types.ObjectId;
  createdAt: Date;
};

export async function findEvidence(filter: Record<string, unknown>) {
  return (await Evidence.find(filter).sort({ createdAt: 1 }).lean()) as unknown as EvidenceRecord[];
}

export async function deleteEvidence(filter: Record<string, unknown>) {
  const ids = (await Evidence.find(filter).select("_id").lean()).map((e) => e._id);
  await Evidence.deleteMany({ _id: { $in: ids } });
  await EvidenceFile.deleteMany({ _id: { $in: ids } });
}
