// Words and helpers for the office's application pages.
import { API_BASE } from "../../api/client";
import type { ApplicationStatus } from "../../api/types";

export const officeStatus: Record<ApplicationStatus, string> = {
  new: "To look at",
  asked: "Waiting for her",
  admitted: "Admitted",
  declined: "Declined",
};
export const statusClass: Record<ApplicationStatus, string> = {
  new: "portal-status portal-status--scheduled",
  asked: "portal-status portal-status--queued",
  admitted: "portal-status portal-status--live",
  declined: "portal-status portal-status--failed",
};
export const tabs: ("" | ApplicationStatus)[] = ["new", "asked", "admitted", "declined", ""];

export const documentUrl = (applicationId: string, documentId: string) => `${API_BASE}/applications/${applicationId}/documents/${documentId}`;
export const letterUrl = (applicationId: string) => `${API_BASE}/applications/${applicationId}/letter.pdf`;

// Her age today, from YYYY-MM-DD.
export function ageOf(dateOfBirth: string) {
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  const now = new Date();
  const hadBirthday = now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= day);
  return now.getFullYear() - year - (hadBirthday ? 0 : 1);
}
