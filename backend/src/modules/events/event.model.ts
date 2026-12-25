import { Schema, model } from "mongoose";
import { AUDIENCES } from "../announcements/announcement.model.js";
import { REPEATS, occurrences } from "./repeat.js";

export const EVENT_CATEGORIES = ["term", "assessment", "meeting", "activity", "holiday", "other"] as const;

// An event on the college calendar, e.g. "Term 1 opens". Dates are kept as YYYY-MM-DD.
// The audience works as for announcements: "public" also shows it on the website's Home page.
const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: { type: String, enum: EVENT_CATEGORIES, required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true }, // the same as startDate for one day
    startTime: { type: String }, // "14:00"; without one it lasts all day
    endTime: { type: String },
    location: { type: String, trim: true },
    audience: { type: [String], enum: AUDIENCES, required: true },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // A repeating event is saved once, with its first date; repeat.ts works out the others.
    repeat: { type: String, enum: REPEATS, default: "none" },
    repeatUntil: { type: String }, // only a yearly event may go on without one
    skipDates: { type: [String], default: undefined }, // dates taken out of the series
    lastDate: { type: String, required: true }, // the last day any of its dates reaches, for searching
  },
  { timestamps: true },
);
eventSchema.index({ startDate: 1, lastDate: 1 });

export const CalendarEvent = model("CalendarEvent", eventSchema, "events");

export type EventRecord = {
  _id: unknown;
  title: string;
  description?: string | null;
  category: string;
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  location?: string | null;
  audience: string[];
  author: unknown; // the account, once populated
  repeat?: string | null;
  repeatUntil?: string | null;
  skipDates?: string[] | null;
};

// Events that may have a date in from..to.
export const rangeFilter = (from: string, to: string) => ({ startDate: { $lte: to }, lastDate: { $gte: from } });

// The name of the holiday on this day, if the calendar has one.
export async function holidayOn(day: string) {
  const events = (await CalendarEvent.find({ category: "holiday", ...rangeFilter(day, day) }).lean()) as unknown as EventRecord[];
  return events.find((e) => occurrences(e, day, day).length > 0)?.title;
}
