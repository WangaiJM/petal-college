import { Schema, model, type Types } from "mongoose";

// One step taken with a cohort: moved to its next module, or trainees marked as completed. Keeps what
// was there before, so it can be shown in the log and undone.
const progressionRunSchema = new Schema(
  {
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true, index: true },
    kind: { type: String, enum: ["module", "completion"], required: true },
    // For a move
    fromModule: { type: Number },
    toModule: { type: Number },
    fromYear: { type: Number },
    toYear: { type: Number },
    // For a completion
    completedOn: { type: String },
    finishedCohort: { type: Boolean, default: false },
    // A move: those who took units with them. A completion: those who completed.
    entries: {
      type: [
        {
          _id: false,
          trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
          name: { type: String, required: true },
          admissionNo: { type: String, required: true },
          carried: { type: [String], default: [] }, // unit names
          loginOff: { type: Schema.Types.ObjectId, ref: "User" }, // the login this switched off
        },
      ],
      default: [],
    },
    runBy: { type: Schema.Types.ObjectId, ref: "User" },
    undoneAt: { type: Date },
    undoneBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const ProgressionRun = model("ProgressionRun", progressionRunSchema);

// A run after .lean(), written by hand because Mongoose's own types are heavy.
export type RunRecord = {
  _id: Types.ObjectId;
  cohort: Types.ObjectId;
  kind: "module" | "completion";
  fromModule?: number;
  toModule?: number;
  fromYear?: number;
  toYear?: number;
  completedOn?: string;
  finishedCohort: boolean;
  entries: { trainee: Types.ObjectId; name: string; admissionNo: string; carried: string[]; loginOff?: Types.ObjectId }[];
  runBy?: Types.ObjectId;
  undoneAt?: Date;
  undoneBy?: Types.ObjectId;
  createdAt: Date;
};
