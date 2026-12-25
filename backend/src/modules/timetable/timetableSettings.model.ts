import { Schema, model } from "mongoose";

// The times of a college day and the rooms. One record for the whole college.
// Lessons point at a period's or room's _id, so renaming one keeps its lessons.
const settingsSchema = new Schema({
  key: { type: String, default: "main", unique: true }, // stops a second record being made
  periods: [
    {
      name: { type: String, required: true, trim: true }, // e.g. "Morning session", "Lunch"
      start: { type: String, required: true }, // "08:00", 24-hour
      end: { type: String, required: true },
      isBreak: { type: Boolean, default: false }, // breaks have no lessons
    },
  ],
  rooms: [{ name: { type: String, required: true, trim: true } }],
});

export const TimetableSettings = model("TimetableSettings", settingsSchema);

export type Period = { id: string; name: string; start: string; end: string; isBreak: boolean };
export type Room = { id: string; name: string };

// Used until the college's own times are typed in.
const DEFAULT_PERIODS = [
  { name: "Session 1", start: "08:00", end: "10:00", isBreak: false },
  { name: "Tea break", start: "10:00", end: "10:30", isBreak: true },
  { name: "Session 2", start: "10:30", end: "12:30", isBreak: false },
  { name: "Lunch", start: "12:30", end: "14:00", isBreak: true },
  { name: "Session 3", start: "14:00", end: "16:00", isBreak: false },
];

// The first call saves the default times, so that every period has a fixed id.
export async function loadTimetableSettings(): Promise<{ periods: Period[]; rooms: Room[] }> {
  const saved =
    (await TimetableSettings.findOne({ key: "main" })) ??
    (await TimetableSettings.findOneAndUpdate({ key: "main" }, { $setOnInsert: { periods: DEFAULT_PERIODS } }, { upsert: true, returnDocument: "after" }));
  return {
    periods: saved!.periods
      .map((p) => ({ id: String(p._id), name: p.name, start: p.start, end: p.end, isBreak: Boolean(p.isBreak) }))
      .sort((a, b) => a.start.localeCompare(b.start)),
    rooms: saved!.rooms.map((r) => ({ id: String(r._id), name: r.name })).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })),
  };
}
