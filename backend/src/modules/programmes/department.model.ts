import { Schema, model } from "mongoose";

// A teaching department, e.g. "Hospitality and Tourism". Every programme belongs to one.
const departmentSchema = new Schema(
  { name: { type: String, required: true, trim: true } },
  { timestamps: true },
);

// No two departments with the same name (capitals ignored).
departmentSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const Department = model("Department", departmentSchema);
