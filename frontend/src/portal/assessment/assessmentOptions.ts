import { API_BASE } from "../../api/client";
import type { AssessmentType, MarkSheetRow, Outcome } from "../../api/types";
import type { User } from "../../auth/authContext";
import { canAnnounceToEveryone } from "../announcements/announcementOptions";

export const assessmentTypes: { value: AssessmentType; label: string }[] = [
  { value: "theory", label: "Theory" },
  { value: "practical", label: "Practical" },
  { value: "oral", label: "Oral" },
  { value: "project", label: "Project" },
];

export const typeName = (type: AssessmentType) => assessmentTypes.find((t) => t.value === type)?.label ?? type;

export const outcomeName = (outcome: Outcome) => (outcome === "competent" ? "Competent" : "Not Yet Competent");
export const outcomeClass = (outcome: Outcome) => `portal-status portal-status--${outcome === "competent" ? "live" : "failed"}`;

// Who can see all of a cohort's results: admins, the principal, and its coordinator (as the backend).
export function seesCohortResults(user: User | null, coordinatorId?: string) {
  return canAnnounceToEveryone(user) || (user?.role === "staff" && user.id === coordinatorId);
}

export const reportUrl = (traineeId: string) => `${API_BASE}/assessment/trainees/${traineeId}/report.pdf`;
export const cohortReportsUrl = (cohortId: string) => `${API_BASE}/assessment/cohorts/${cohortId}/reports.pdf`;

// A mark as shown and typed: "" is not marked yet, "A" is absent.
export type TypedMark = { score: number | null; absent: boolean };

export function markText(mark?: { score?: number; absent?: boolean }) {
  if (!mark) return "";
  return mark.absent ? "A" : String(mark.score ?? "");
}

// What was typed, or null if it is not a mark.
export function readMark(text: string): TypedMark | null {
  const value = text.trim();
  if (!value) return { score: null, absent: false };
  if (/^(a|abs|absent)$/i.test(value)) return { score: null, absent: true };
  return /^\d+(\.\d+)?$/.test(value) ? { score: Number(value), absent: false } : null;
}

// What has been typed for one trainee and not saved yet.
export type RowEdit = { marks: Record<string, string>; comment: string };

export function startEdit(row: MarkSheetRow): RowEdit {
  return { marks: Object.fromEntries(Object.entries(row.marks).map(([id, mark]) => [id, markText(mark)])), comment: row.comment ?? "" };
}
