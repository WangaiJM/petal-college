import { Schema, model, type Types } from "mongoose";

// The college's own certificate for one of its short courses. (CDACC's certificates are in
// cdacc/certificate.model.ts.) What is printed on it is a copy, so it never changes afterwards. One
// with a mistake is cancelled and a new one issued: numbers are never used twice.
const certificateSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // e.g. "PLV-C-00012"
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true, index: true },
    programme: { type: Schema.Types.ObjectId, ref: "Programme", required: true },
    name: { type: String, required: true },
    admissionNo: { type: String, required: true },
    course: { type: String, required: true },
    units: { type: [String], default: [] },
    completedOn: { type: String, required: true },
    issuedOn: { type: String, required: true },
    collectedOn: { type: String },
    collectedBy: { type: String, trim: true }, // empty when she came herself
    cancelled: { type: Boolean, default: false },
    cancelReason: { type: String, trim: true },
  },
  { timestamps: true },
);
// One valid certificate for each trainee and course, even if two admins issue at the same moment.
certificateSchema.index({ trainee: 1, programme: 1 }, { unique: true, partialFilterExpression: { cancelled: false } });

export const CollegeCertificate = model("CollegeCertificate", certificateSchema);

export type CollegeCertificateRecord = {
  _id: Types.ObjectId;
  number: string;
  trainee: Types.ObjectId;
  programme: Types.ObjectId;
  name: string;
  admissionNo: string;
  course: string;
  units: string[];
  completedOn: string;
  issuedOn: string;
  collectedOn?: string;
  collectedBy?: string;
  cancelled: boolean;
  cancelReason?: string;
};

// Does one of these trainees hold a certificate that still stands? Then she must stay completed.
export const holdsCertificate = (traineeIds: unknown[]) => CollegeCertificate.exists({ trainee: { $in: traineeIds }, cancelled: false } as Record<string, unknown>);
