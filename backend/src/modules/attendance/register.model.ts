import { Schema, model } from "mongoose";

export const ATTENDANCE_STATUSES = ["present", "late", "absent", "excused"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

// The register of one session: one unit of one cohort, on one day, from `start` to `end`.
// It keeps its own times, so changing the timetable later doesn't change registers already taken.
const registerSchema = new Schema(
  {
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true },
    unit: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    start: { type: String, required: true }, // "08:00"
    end: { type: String, required: true },
    records: [
      {
        _id: false,
        trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
        status: { type: String, enum: ATTENDANCE_STATUSES, required: true },
        note: { type: String, trim: true }, // e.g. "Sick, called in". She can see it
      },
    ],
    takenBy: { type: Schema.Types.ObjectId, ref: "User" }, // who saved it last
  },
  { timestamps: true },
);

registerSchema.index({ cohort: 1, unit: 1, date: 1, start: 1 }, { unique: true });
registerSchema.index({ "records.trainee": 1 });
registerSchema.index({ date: 1 });

export const Register = model("Register", registerSchema);

export type RegisterRecord = {
  _id: unknown;
  cohort: unknown;
  unit: unknown;
  date: string;
  start: string;
  end: string;
  records: { trainee: unknown; status: AttendanceStatus; note?: string }[];
  takenBy?: unknown;
  updatedAt: Date;
};

export async function findRegisters(filter: Record<string, unknown>) {
  return (await Register.find(filter).sort({ date: -1, start: -1 }).lean()) as unknown as RegisterRecord[];
}

// The lowest attendance the college accepts. A setting, because the rule isn't confirmed.
// It only marks low figures; nothing is blocked by it.
const settingsSchema = new Schema({ key: { type: String, default: "main", unique: true }, minPercent: { type: Number, min: 0, max: 100, default: 75 } });
export const AttendanceSettings = model("AttendanceSettings", settingsSchema);
export async function loadMinPercent() {
  return (await AttendanceSettings.findOne({ key: "main" }))?.minPercent ?? 75;
}
