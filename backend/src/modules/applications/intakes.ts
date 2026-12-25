// Small rules about intakes and admission numbers. Plain functions, so they can be tested alone.
import { INTAKE_MONTHS } from "../cohorts/cohort.model.js";

export type Intake = { month: number; year: number };
const MONTHS: Record<number, string> = { 1: "January", 5: "May", 9: "September" };

export const intakeName = (i: Intake) => `${MONTHS[i.month]} ${i.year}`;
export const sameIntake = (a: Intake, b: Intake) => a.month === b.month && a.year === b.year;

// The next three intakes, the current month's included. Someone who is later than that is admitted
// by the office, which may put her in any cohort.
export function openIntakes(today: string): Intake[] {
  const [year, month] = today.split("-").map(Number);
  return [year, year + 1]
    .flatMap((y) => INTAKE_MONTHS.map((m) => ({ month: m as number, year: y })))
    .filter((i) => i.year > year || i.month >= month)
    .slice(0, 3);
}

// The term she starts in: January is Term 1, May Term 2 and September Term 3.
export const termOfIntake = (month: number) => Math.floor((month - 1) / 4) + 1;

// Suggests the number after this one: "PLV/009" gives "PLV/010". A year is not the part that counts,
// so "PLV/041/2027" gives "PLV/042/2027". Undefined if there is nothing to count up.
export function numberAfter(admissionNo: string) {
  const runs = [...admissionNo.matchAll(/\d+/g)];
  const run = runs.reverse().find((r) => !/^(19|20)\d\d$/.test(r[0]) && r[0].length < 10);
  if (!run) return undefined;
  const next = String(Number(run[0]) + 1).padStart(run[0].length, "0");
  return admissionNo.slice(0, run.index) + next + admissionNo.slice(run.index + run[0].length);
}
