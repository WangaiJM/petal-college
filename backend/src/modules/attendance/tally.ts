// Counting attendance. Pure functions.
import type { AttendanceStatus } from "./register.model.js";

export type Tally = Record<AttendanceStatus, number> & { sessions: number; percent: number | null };

// Late counts as attended. Excused doesn't: she had a good reason, but she missed the training.
// percent is null when no register names her.
export function tally(statuses: AttendanceStatus[]): Tally {
  const count = (status: AttendanceStatus) => statuses.filter((s) => s === status).length;
  const counts = { present: count("present"), late: count("late"), absent: count("absent"), excused: count("excused") };
  const sessions = statuses.length;
  // Rounded down, so that 74.9% is never shown as reaching 75%.
  return { ...counts, sessions, percent: sessions === 0 ? null : Math.floor(((counts.present + counts.late) * 100) / sessions) };
}

export const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) => a.start < b.end && b.start < a.end;
