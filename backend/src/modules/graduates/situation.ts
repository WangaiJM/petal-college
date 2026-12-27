// Where a graduate stands. Pure functions.
import type { Situation } from "./followUp.model.js";

type Entry = { date: string; situation: Situation };

// What she last told the college. A day nobody could reach her doesn't change that. Latest first.
export const latestKnown = <T extends Entry>(entries: T[]) => entries.find((e) => e.situation !== "not-reached");

export const EVERY_MONTHS = 6;

// Six months after a day: 31 August gives the last day of February.
export function monthsAfter(day: string, months: number) {
  const [year, month, date] = day.split("-").map(Number);
  const lastOfMonth = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, lastOfMonth))).toISOString().slice(0, 10);
}

// Time to ask again: six months after she completed, and then six months after the last try.
export function isDue(completedOn: string | undefined, lastTry: string | undefined, today: string) {
  const from = lastTry ?? completedOn;
  return !from || monthsAfter(from, EVERY_MONTHS) <= today;
}
