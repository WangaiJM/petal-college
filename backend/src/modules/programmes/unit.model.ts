import { Schema, model } from "mongoose";

// CDACC's three kinds of unit of competency.
export const UNIT_KINDS = ["basic", "common", "core"] as const;

// A unit of competency in one programme. A unit taught in two programmes is entered in both,
// because its code, module and hours can differ.
const unitSchema = new Schema(
  {
    programme: { type: Schema.Types.ObjectId, ref: "Programme", required: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: UNIT_KINDS, required: true },
    moduleNumber: { type: Number, min: 1, required: true },
    hours: { type: Number, min: 1 },
  },
  { timestamps: true },
);

unitSchema.index({ programme: 1, code: 1 }, { unique: true });

export const Unit = model("Unit", unitSchema);

type UnitRecord = {
  _id: unknown;
  code: string;
  name: string;
  kind: string;
  moduleNumber: number;
  hours?: number | null;
};

export function unitView(unit: UnitRecord) {
  return {
    id: String(unit._id),
    code: unit.code,
    name: unit.name,
    kind: unit.kind,
    moduleNumber: unit.moduleNumber,
    hours: unit.hours ?? undefined,
  };
}

// A programme's units in the order they are taught.
export async function unitsOf(programmeId: unknown) {
  return Unit.find({ programme: programmeId } as Record<string, unknown>)
    .sort({ moduleNumber: 1, code: 1 })
    .lean();
}
