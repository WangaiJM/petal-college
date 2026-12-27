import { Schema, model } from "mongoose";

// tool: lent out and brought back. material: used up.
export const ITEM_KINDS = ["tool", "material"] as const;

// Something the college keeps in its store. How many there are is never saved here: it is worked
// out from the moves, see stock.ts.
const itemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ITEM_KINDS, required: true },
    unit: { type: String, required: true, trim: true }, // what is counted: "pieces", "kg", "bottles"
    place: { type: String, trim: true }, // where it is kept
    minimum: { type: Number, min: 0, default: 0 }, // to be bought again below this. 0: no warning
    note: { type: String, trim: true },
    isActive: { type: Boolean, default: true }, // off when the college no longer uses it
  },
  { timestamps: true },
);

export const StoreItem = model("StoreItem", itemSchema);
