import { Schema, model } from "mongoose";

// "cdacc": assessed by TVET CDACC. "short": the college's own short course, e.g. Computer Packages.
export const PROGRAMME_TYPES = ["cdacc", "short"] as const;

export const MAX_MODULES = 12;

// A course the college teaches, e.g. "Diploma in ICT" (code ICT6).
const programmeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true, unique: true },
    department: { type: Schema.Types.ObjectId, ref: "Department", required: true },
    type: { type: String, enum: PROGRAMME_TYPES, required: true },
    level: { type: Number, min: 1, max: 10 }, // only for CDACC programmes
    durationMonths: { type: Number, min: 1 },
    // The modules in order, by name. A name may be blank: the first is then just "Module 1".
    modules: { type: [String], required: true },
    // Switched off when the college stops offering it. Existing cohorts carry on.
    isActive: { type: Boolean, default: true },

    // The public Programs page shows offered programmes, unless this is off.
    onWebsite: { type: Boolean, default: true },
    description: { type: String, trim: true },
    picture: { type: String }, // an uploaded file, "media:<id>"
  },
  { timestamps: true },
);

export const Programme = model("Programme", programmeSchema);
