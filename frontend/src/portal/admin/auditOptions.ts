// Names shown on the Audit Log page. The backend records the raw request ("PATCH /api/users/:id");
// these turn it into plain words. An action missing from the list is shown as recorded.
import { csvValue } from "../../utils/files";

export type AuditEntry = {
  id: string;
  at: string;
  actor?: string;
  actorName?: string;
  actorRole?: string;
  action: string;
  area: string;
  path?: string;
  targetId?: string;
  label?: string;
  details?: unknown;
  ip?: string;
};

export const areaNames: Record<string, string> = {
  auth: "Logins and passwords",
  users: "User accounts",
  announcements: "Announcements",
  contact: "Website messages",
  "email-log": "Email",
  maintenance: "Maintenance mode",
};

// [method, address pattern, words]. ":id" stands for any record id.
const actionList: [string, string, string][] = [
  ["", "login", "Logged in"],
  ["", "login-failed", "Failed login"],
  ["", "password-link", "Asked for a password link"],
  ["", "password-reset", "Chose a new password from an emailed link"],
  ["", "script", "Server script"],
  ["POST", "/api/auth/change-password", "Changed their password"],
  ["POST", "/api/users", "Created a user account"],
  ["PATCH", "/api/users/:id", "Edited a user account"],
  ["POST", "/api/users/:id/reset-password", "Reset a password"],
  ["DELETE", "/api/users/:id", "Deleted a user account"],
  ["PATCH", "/api/contact/:id", "Marked a website message"],
  ["DELETE", "/api/contact/:id", "Deleted a website message"],
  ["POST", "/api/announcements", "Posted an announcement"],
  ["PATCH", "/api/announcements/:id", "Edited an announcement"],
  ["DELETE", "/api/announcements/:id", "Deleted an announcement"],
  ["POST", "/api/announcements/files", "Uploaded an announcement file"],
  ["POST", "/api/email-log/:id/retry", "Retried an email"],
  ["POST", "/api/email-log/test", "Sent a test email"],
  ["PUT", "/api/maintenance", "Changed maintenance mode"],
  ["POST", "/api/users/:id/password-link", "Emailed a password link"],
];

const actionWords = new Map(actionList.map(([method, path, words]) => [`${method} ${path}`.trim(), words]));

export function actionName(entry: AuditEntry) {
  return actionWords.get(entry.action.replace(/\/$/, "")) ?? entry.action;
}

// The Audit Log as CSV, for Excel: one row per entry, newest first, with the same words as the page.
export function auditCsv(entries: AuditEntry[]) {
  const header = ["When (Kenya time)", "Who", "Role", "What", "Item", "Area", "IP address", "Details"];
  const rows = entries.map((entry) => [
    kenyaTime(entry.at),
    entry.actorName ?? "Unknown",
    entry.actorRole ?? "",
    actionName(entry),
    entry.label ?? "",
    areaNames[entry.area] ?? entry.area,
    entry.ip ?? "",
    entry.details === undefined ? "" : JSON.stringify(entry.details),
  ]);
  return [header, ...rows].map((row) => row.map(csvValue).join(",")).join("\r\n");
}

// "2026-12-24 14:05" in Kenyan time (sorts correctly in a spreadsheet).
function kenyaTime(iso: string) {
  return new Date(iso).toLocaleString("sv-SE", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}
