// The rules of industrial attachment that need no database: where a placement stands, its weeks, and
// its result.

export type Placement = { startDate: string; endDate: string; stoppedOn?: string | null; result?: unknown };

// coming: not started. on: she is there now. to-assess: over, without a result. done: has a result.
export type PlacementState = "coming" | "on" | "to-assess" | "done" | "stopped";

// Her last day there: earlier than planned if it was stopped.
export const lastDay = (p: Placement) => p.stoppedOn ?? p.endDate;

export function stateOf(p: Placement, today: string): PlacementState {
  if (p.result) return "done";
  if (p.stoppedOn) return "stopped";
  if (p.startDate > today) return "coming";
  return p.endDate >= today ? "on" : "to-assess";
}

export const overlaps = (a: Placement, b: Placement) => a.startDate <= lastDay(b) && b.startDate <= lastDay(a);

export function addDays(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// The Monday of the week a day is in.
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));

// The Mondays of the weeks from one day to another. The first and last week may be part weeks.
export function weeksOf(from: string, to: string) {
  const weeks: string[] = [];
  for (let week = mondayOf(from); week <= to; week = addDays(week, 7)) weeks.push(week);
  return weeks;
}

// The weeks that are over, so should be in the logbook.
export const weeksDue = (p: Placement, today: string) => weeksOf(p.startDate, lastDay(p)).filter((week) => addDays(week, 6) < today || lastDay(p) < today);

export type Outcome = "competent" | "not-yet-competent";

// The total of all the marks. The percentage is rounded down, so 49.96% never looks like a pass at 50%.
export function resultOf(scores: { outOf: number; mark: number }[], passMark: number): { percent: number; outcome: Outcome } {
  const outOf = scores.reduce((sum, s) => sum + s.outOf, 0);
  const total = scores.reduce((sum, s) => sum + s.mark, 0);
  const exact = outOf > 0 ? (total * 100) / outOf : 0;
  // Adding a tiny amount undoes rounding errors such as 28.999999999999996.
  const percent = Math.floor(exact * 10 + 1e-6) / 10;
  return { percent, outcome: exact + 1e-7 >= passMark ? "competent" : "not-yet-competent" };
}
