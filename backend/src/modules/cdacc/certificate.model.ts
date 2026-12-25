import { Schema, model } from "mongoose";

// full: for the whole course. partial: for some units only.
export const CERTIFICATE_KINDS = ["full", "partial"] as const;

// A certificate from CDACC that the college received for a trainee, and when she collected it.
const certificateSchema = new Schema(
  {
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true, index: true },
    kind: { type: String, enum: CERTIFICATE_KINDS, required: true },
    course: { type: String, required: true, trim: true }, // as printed on it
    number: { type: String, trim: true, uppercase: true },
    receivedOn: { type: String, required: true },
    collectedOn: { type: String },
    collectedBy: { type: String, trim: true }, // empty when she came herself
    note: { type: String, trim: true },
  },
  { timestamps: true },
);

export const Certificate = model("Certificate", certificateSchema);

export type CertificateRecord = {
  _id: unknown;
  trainee: unknown;
  kind: string;
  course: string;
  number?: string | null;
  receivedOn: string;
  collectedOn?: string | null;
  collectedBy?: string | null;
  note?: string | null;
};

// The note is for staff only.
export function certificateView(c: CertificateRecord, forStaff: boolean) {
  return {
    id: String(c._id),
    kind: c.kind,
    course: c.course,
    number: c.number ?? undefined,
    receivedOn: c.receivedOn,
    collectedOn: c.collectedOn ?? undefined,
    collectedBy: c.collectedBy ?? undefined,
    note: forStaff ? (c.note ?? undefined) : undefined,
  };
}
