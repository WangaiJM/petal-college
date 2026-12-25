// Whether a trainee is ready to be registered with CDACC for a unit. Plain functions, so they can
// be tested alone. Not being ready is a warning an admin can overrule; being blocked is not.
import type { OfficialOutcome } from "./entry.model.js";

// The details on her record that can be asked for, and their names in messages.
const DETAIL_NAMES = {
  dateOfBirth: "date of birth",
  idNumber: "ID number",
  phone: "phone number",
  email: "email address",
  kcseGrade: "KCSE grade",
  photo: "photo",
  cdaccRegNo: "CDACC registration number",
};
export type DetailKey = keyof typeof DETAIL_NAMES;
export const DETAIL_KEYS = Object.keys(DETAIL_NAMES) as DetailKey[];

export type Checks = { details: DetailKey[]; competent: boolean; portfolio: boolean; fees: boolean };

export function missingDetails(trainee: Partial<Record<DetailKey, unknown>>, checks: Checks) {
  return DETAIL_KEYS.filter((key) => checks.details.includes(key) && !trainee[key]).map((key) => DETAIL_NAMES[key]);
}

export type UnitState = {
  outcome?: "competent" | "not-yet-competent"; // her latest released result in the college
  hasChecklist: boolean;
  portfolioComplete: boolean;
  verifierWantsAction: boolean;
  owesFees?: boolean;
};

export function unitProblems(state: UnitState, checks: Checks) {
  const problems: string[] = [];
  if (checks.competent && state.outcome !== "competent") problems.push(state.outcome ? "Not Yet Competent" : "No result");
  if (checks.portfolio) {
    if (!state.hasChecklist) problems.push("No evidence checklist");
    else if (!state.portfolioComplete) problems.push("Evidence incomplete");
    else if (state.verifierWantsAction) problems.push("Verifier wants action");
  }
  if (checks.fees && state.owesFees) problems.push("Fees unpaid");
  return problems;
}

// Why she can't be registered for a unit again, from her entries for it in all series.
export function blockedBecause(entries: { outcome?: OfficialOutcome }[]) {
  if (entries.some((e) => e.outcome === "competent")) return "CDACC has already found her Competent in this unit.";
  if (entries.some((e) => !e.outcome)) return "She is already entered for this unit, and has no result yet.";
  return undefined;
}
