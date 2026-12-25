import { Schema, model } from "mongoose";

// Teaching days: Monday (1) to Friday (5).
export const DAYS = [1, 2, 3, 4, 5] as const;
export const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

// One lesson on a cohort's weekly timetable. The trainer isn't kept here: it is whoever trains the
// unit in that cohort (see unitTrainer.model.ts), so changing the trainer changes the timetable too.
const lessonSchema = new Schema(
  {
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true },
    day: { type: Number, min: 1, max: 5, required: true }, // one of DAYS
    period: { type: Schema.Types.ObjectId, required: true }, // from the timetable settings
    unit: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    room: { type: Schema.Types.ObjectId }, // from the timetable settings
  },
  { timestamps: true },
);

// One lesson per cohort at a time.
lessonSchema.index({ cohort: 1, day: 1, period: 1 }, { unique: true });

export const Lesson = model("Lesson", lessonSchema);
