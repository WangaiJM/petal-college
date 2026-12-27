import { Schema, model, type Types } from "mongoose";

// received: bought or donated. issued: lent (a tool) or used (a material). returned and lost belong
// to an earlier issue. count: the difference found when the store was counted.
export const MOVE_KINDS = ["received", "issued", "returned", "lost", "count"] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

// Each time something came into the store or went out. One recorded by mistake is cancelled, never
// deleted.
const moveSchema = new Schema(
  {
    item: { type: Schema.Types.ObjectId, ref: "StoreItem", required: true, index: true },
    kind: { type: String, enum: MOVE_KINDS, required: true },
    quantity: { type: Number, required: true }, // above 0, but a count may be below
    date: { type: String, required: true },
    issue: { type: Schema.Types.ObjectId, ref: "StoreMove", index: true }, // which issue came back, or was lost
    person: { type: String, trim: true }, // who was given it
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", index: true }, // for whose training
    dueOn: { type: String }, // when a tool should be back
    supplier: { type: String, trim: true },
    cost: { type: Number, min: 0 }, // in KES, for all of them
    reference: { type: String, trim: true }, // invoice or delivery note number
    note: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
    cancelled: { type: Boolean, default: false },
    cancelReason: { type: String, trim: true },
  },
  { timestamps: true },
);

export const StoreMove = model("StoreMove", moveSchema);

export type MoveRecord = {
  _id: Types.ObjectId;
  item: Types.ObjectId;
  kind: MoveKind;
  quantity: number;
  date: string;
  issue?: Types.ObjectId;
  person?: string;
  cohort?: Types.ObjectId;
  dueOn?: string;
  supplier?: string;
  cost?: number;
  reference?: string;
  note?: string;
  recordedBy?: Types.ObjectId;
  cancelled: boolean;
  cancelReason?: string;
};

// Latest first.
export async function findMoves(filter: Record<string, unknown>) {
  return (await StoreMove.find(filter).sort({ date: -1, createdAt: -1 }).lean()) as unknown as MoveRecord[];
}
