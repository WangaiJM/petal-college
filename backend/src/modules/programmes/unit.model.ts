import { Schema, model } from "mongoose";
import { ITEM_TYPES, type Item } from "../assessment/outcome.js";
import type { ChecklistItem } from "../portfolio/summary.js";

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
    // How it is assessed, e.g. a theory test out of 40 worth 30%. The weights add up to 100.
    items: {
      type: [
        {
          name: { type: String, required: true, trim: true },
          type: { type: String, enum: ITEM_TYPES, required: true },
          outOf: { type: Number, min: 1, required: true },
          weight: { type: Number, min: 1, max: 100, required: true },
        },
      ],
      default: [],
    },
    // The evidence a trainee must give, e.g. a photo of the finished garment.
    evidence: {
      type: [
        {
          name: { type: String, required: true, trim: true },
          note: { type: String, trim: true, default: "" },
          required: { type: Boolean, required: true },
        },
      ],
      default: [],
    },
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

// A unit's assessment items, from a document or a plain record.
export function itemsOf(unit: { items?: unknown }): Item[] {
  return ((unit.items ?? []) as (Omit<Item, "id"> & { _id: unknown })[]).map((item) => ({
    id: String(item._id),
    name: item.name,
    type: item.type,
    outOf: item.outOf,
    weight: item.weight,
  }));
}

// A unit's evidence checklist, from a document or a plain record.
export function checklistOf(unit: { evidence?: unknown }): ChecklistItem[] {
  return ((unit.evidence ?? []) as (Omit<ChecklistItem, "id"> & { _id: unknown })[]).map((item) => ({
    id: String(item._id),
    name: item.name,
    note: item.note || undefined,
    required: item.required,
  }));
}

// A programme's units in the order they are taught.
export async function unitsOf(programmeId: unknown) {
  return Unit.find({ programme: programmeId } as Record<string, unknown>)
    .sort({ moduleNumber: 1, code: 1 })
    .lean();
}
