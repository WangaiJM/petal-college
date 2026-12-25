// Words and helpers for the industrial attachment pages.
import { API_BASE } from "../../api/client";
import type { AttachmentRow, AttachmentState, LogStatus, MarkedBy } from "../../api/types";
import type { User } from "../../auth/authContext";
import { formatDate, toDateInput } from "../../utils/date";

// Admins, and staff whose position has the word "liaison", as in the backend's attachments/access.ts.
export function managesAttachments(user: User | null) {
  return user?.role === "admin" || (user?.role === "staff" && /\bliaison\b/i.test(user.position ?? ""));
}

export const stateNames: Record<AttachmentState, string> = { coming: "Coming", on: "There now", "to-assess": "Over, no result yet", done: "Result released", stopped: "Ended early" };
const stateColours: Record<AttachmentState, string> = { coming: "queued", on: "live", "to-assess": "scheduled", done: "sent", stopped: "failed" };
export const stateClass = (state: AttachmentState) => `portal-status portal-status--${stateColours[state]}`;

export const logStatusNames: Record<LogStatus, string> = { waiting: "Waiting to be checked", checked: "Checked", returned: "To put right" };
const logColours: Record<LogStatus, string> = { waiting: "scheduled", checked: "live", returned: "failed" };
export const logClass = (status: LogStatus) => `portal-status portal-status--${logColours[status]}`;

export const markedByNames: Record<MarkedBy, string> = { host: "Host's supervisor", college: "College" };
export { outcomeName } from "../assessment/assessmentOptions";
export const visitNames = { visit: "Visit", call: "Phone call" };

export const datesText = (a: { startDate: string; endDate: string }) => `${formatDate(a.startDate)} – ${formatDate(a.endDate)}`;
export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// What still needs doing, in a few words each.
export function attachmentNeeds(a: AttachmentRow, visitsNeeded: number) {
  if (a.state === "done" || a.state === "stopped") return [];
  const needs: string[] = [];
  if (!a.assessorName) needs.push("No assessor");
  if (a.weeksToCheck > 0) needs.push(`${count(a.weeksToCheck, "week")} to check`);
  if (a.weeksMissing > 0) needs.push(`${count(a.weeksMissing, "week")} not written`);
  if (a.state === "to-assess" && a.visitsMade < visitsNeeded) needs.push(`${a.visitsMade} of ${count(visitsNeeded, "visit")} made`);
  if (a.state === "to-assess") needs.push("Result");
  return needs;
}

// The Friday that ends an attachment of so many weeks.
export function suggestedEnd(startDate: string, weeks: number) {
  if (!startDate) return "";
  const day = new Date(`${startDate}T12:00:00`);
  day.setDate(day.getDate() + weeks * 7 - 1 - ((day.getDay() + 1) % 7)); // back to the Friday before
  return toDateInput(day.toISOString());
}

export const letterUrl = (id: string) => `${API_BASE}/attachments/${id}/letter.pdf`;
export const logbookUrl = (id: string) => `${API_BASE}/attachments/${id}/logbook.pdf`;
