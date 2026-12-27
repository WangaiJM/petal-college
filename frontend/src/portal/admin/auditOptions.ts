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
  profile: "Own profile",
  announcements: "Announcements",
  departments: "Departments",
  programmes: "Programmes",
  units: "Units",
  cohorts: "Cohorts",
  trainees: "Trainees",
  assessment: "Assessment",
  portfolio: "Portfolio of evidence",
  cdacc: "CDACC registration and results",
  progression: "Progression and completion",
  certificates: "Short-course certificates",
  fees: "Fees",
  applications: "Applications",
  timetable: "Timetables",
  attendance: "Attendance",
  attachments: "Industrial attachment",
  graduates: "Graduates",
  reports: "Reports",
  events: "Calendar",
  contact: "Website messages",
  site: "Website pages",
  media: "Website pictures and files",
  gallery: "Gallery",
  "email-log": "Email",
  maintenance: "Maintenance mode",
};

// [method, address pattern, words]. ":id" stands for any record id, ":date" for a day.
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
  ["DELETE", "/api/users/:id/photo", "Removed a person's photo"],
  ["PATCH", "/api/profile", "Changed their phone number"],
  ["POST", "/api/profile/photo", "Changed their photo"],
  ["DELETE", "/api/profile/photo", "Removed their photo"],
  ["PUT", "/api/site/pages/:page", "Edited a website page"],
  ["POST", "/api/site/pages/:page/undo", "Undid the last change to a website page"],
  ["POST", "/api/media", "Uploaded a picture or file for the website"],
  ["DELETE", "/api/media/:id", "Deleted a website picture or file"],
  ["POST", "/api/gallery/albums", "Added an album"],
  ["PATCH", "/api/gallery/albums/:id", "Changed an album"],
  ["DELETE", "/api/gallery/albums/:id", "Deleted an album"],
  ["POST", "/api/gallery/albums/:id/photos", "Added a photo to an album"],
  ["PUT", "/api/gallery/albums/:id/order", "Reordered an album's photos"],
  ["PATCH", "/api/gallery/photos/:id", "Changed a photo's caption"],
  ["POST", "/api/gallery/photos/:id/move", "Moved a photo to another album"],
  ["DELETE", "/api/gallery/photos/:id", "Deleted a photo"],
  ["POST", "/api/departments", "Added a department"],
  ["PATCH", "/api/departments/:id", "Renamed a department"],
  ["DELETE", "/api/departments/:id", "Deleted a department"],
  ["POST", "/api/programmes", "Added a programme"],
  ["PATCH", "/api/programmes/:id", "Edited a programme"],
  ["DELETE", "/api/programmes/:id", "Deleted a programme"],
  ["POST", "/api/units", "Added a unit"],
  ["POST", "/api/units/import", "Imported units"],
  ["PATCH", "/api/units/:id", "Edited a unit"],
  ["DELETE", "/api/units/:id", "Deleted a unit"],
  ["POST", "/api/cohorts", "Added a cohort"],
  ["PATCH", "/api/cohorts/:id", "Edited a cohort"],
  ["DELETE", "/api/cohorts/:id", "Deleted a cohort"],
  ["PUT", "/api/cohorts/:id/trainers", "Set who trains a unit"],
  ["POST", "/api/trainees", "Added a trainee"],
  ["POST", "/api/trainees/import", "Imported trainees"],
  ["PATCH", "/api/trainees/:id", "Edited a trainee"],
  ["DELETE", "/api/trainees/:id", "Deleted a trainee"],
  ["POST", "/api/trainees/:id/login", "Created a trainee's login"],
  ["POST", "/api/trainees/:id/guardians", "Linked a guardian"],
  ["DELETE", "/api/trainees/:id/guardians/:id", "Unlinked a guardian"],
  ["POST", "/api/trainees/:id/photo", "Changed a trainee's photo"],
  ["DELETE", "/api/trainees/:id/photo", "Removed a trainee's photo"],
  ["PUT", "/api/assessment/rules", "Changed the assessment rules"],
  ["PUT", "/api/assessment/units/:id", "Set a unit's assessments"],
  ["PUT", "/api/assessment/cohorts/:id/units/:id/marks", "Entered marks"],
  ["POST", "/api/assessment/cohorts/:id/units/:id/import", "Imported marks"],
  ["POST", "/api/assessment/cohorts/:id/units/:id/release", "Released results"],
  ["POST", "/api/assessment/cohorts/:id/units/:id/reassess", "Started a reassessment"],
  ["POST", "/api/assessment/attempts/:id/reopen", "Took back a result to correct it"],
  ["DELETE", "/api/assessment/attempts/:id", "Cancelled a reassessment"],
  ["PUT", "/api/portfolio/settings", "Changed the portfolio settings"],
  ["PUT", "/api/portfolio/units/:id", "Set a unit's evidence checklist"],
  ["POST", "/api/portfolio/cohorts/:id/units/:id/sample", "Picked a sample to verify"],
  ["POST", "/api/portfolio/trainees/:id/units/:id/items/:id/files", "Uploaded evidence"],
  ["POST", "/api/portfolio/files/:id/decision", "Checked evidence"],
  ["DELETE", "/api/portfolio/files/:id", "Deleted evidence"],
  ["PUT", "/api/portfolio/trainees/:id/units/:id/verification", "Verified a trainee's evidence"],
  ["DELETE", "/api/portfolio/trainees/:id/units/:id/verification", "Withdrew a sign-off or sample pick"],
  ["", "cdacc-export", "Downloaded a CDACC list with ID numbers"],
  ["PUT", "/api/cdacc/checks", "Changed the registration checks"],
  ["POST", "/api/cdacc/series", "Added an assessment series"],
  ["PUT", "/api/cdacc/series/:id", "Edited an assessment series"],
  ["DELETE", "/api/cdacc/series/:id", "Deleted an assessment series"],
  ["POST", "/api/cdacc/series/:id/entries", "Added trainees to a CDACC list"],
  ["POST", "/api/cdacc/series/:id/register", "Marked trainees as registered with CDACC, or not"],
  ["POST", "/api/cdacc/series/:id/remove", "Removed trainees from a CDACC list"],
  ["PUT", "/api/cdacc/series/:id/results", "Entered CDACC results"],
  ["POST", "/api/cdacc/trainees/:id/certificates", "Recorded a certificate"],
  ["PUT", "/api/cdacc/certificates/:id", "Edited a certificate record"],
  ["DELETE", "/api/cdacc/certificates/:id", "Deleted a certificate record"],
  ["POST", "/api/progression/cohorts/:id/move", "Moved a cohort to its next module"],
  ["POST", "/api/progression/cohorts/:id/complete", "Marked trainees as completed"],
  ["POST", "/api/progression/runs/:id/undo", "Undid a move or completion"],
  ["POST", "/api/certificates", "Issued short-course certificates"],
  ["PUT", "/api/certificates/:id/collected", "Recorded who collected a short-course certificate"],
  ["POST", "/api/certificates/:id/cancel", "Cancelled a short-course certificate"],
  ["PUT", "/api/fees/structures", "Set the fees of a programme"],
  ["POST", "/api/fees/structures/copy", "Copied fees to another year"],
  ["POST", "/api/fees/invoices/bill", "Billed a term"],
  ["PUT", "/api/fees/invoices/:id", "Changed an invoice"],
  ["DELETE", "/api/fees/invoices/:id", "Deleted an invoice"],
  ["POST", "/api/fees/invoices/:id/email", "Emailed an invoice"],
  ["PUT", "/api/fees/trainees/:id/aid", "Set a trainee's bursary or sponsor share"],
  ["POST", "/api/fees/payments", "Recorded a payment"],
  ["POST", "/api/fees/payments/:id/cancel", "Cancelled a payment"],
  ["POST", "/api/fees/reminders", "Sent fee reminders"],
  ["PUT", "/api/applications/settings", "Changed the application settings"],
  ["POST", "/api/applications/:id/documents", "Added a document to an application"],
  ["DELETE", "/api/applications/:id/documents/:id", "Removed a document from an application"],
  ["POST", "/api/applications/:id/fee", "Recorded an application fee"],
  ["POST", "/api/applications/:id/ask", "Asked an applicant for something"],
  ["POST", "/api/applications/:id/decline", "Declined an application"],
  ["POST", "/api/applications/:id/reopen", "Opened an application again"],
  ["POST", "/api/applications/:id/admit", "Admitted an applicant"],
  ["DELETE", "/api/applications/:id", "Deleted an application"],
  ["PUT", "/api/timetable/settings", "Changed the periods or rooms"],
  ["PUT", "/api/timetable/cohorts/:id/lessons", "Changed a timetable"],
  ["DELETE", "/api/timetable/cohorts/:id/lessons", "Cleared a timetable"],
  ["PUT", "/api/attendance/settings", "Changed the lowest attendance"],
  ["PUT", "/api/attendance/register", "Took or corrected a register"],
  ["DELETE", "/api/attendance/registers/:id", "Deleted a register"],
  ["PUT", "/api/attachments/settings", "Changed the attachment settings"],
  ["POST", "/api/attachments/hosts", "Added a host organisation"],
  ["PATCH", "/api/attachments/hosts/:id", "Edited a host organisation"],
  ["DELETE", "/api/attachments/hosts/:id", "Deleted a host organisation"],
  ["POST", "/api/attachments", "Placed a trainee on attachment"],
  ["PATCH", "/api/attachments/:id", "Edited an attachment"],
  ["DELETE", "/api/attachments/:id", "Deleted an attachment"],
  ["POST", "/api/attachments/:id/stop", "Ended an attachment early"],
  ["DELETE", "/api/attachments/:id/stop", "Took back an attachment's early end"],
  ["PUT", "/api/attachments/:id/weeks/:date", "Wrote a week of a logbook"],
  ["POST", "/api/attachments/:id/weeks/:date/check", "Checked a week of a logbook"],
  ["POST", "/api/attachments/:id/visits", "Added an attachment visit"],
  ["PATCH", "/api/attachments/:id/visits/:id", "Edited an attachment visit"],
  ["DELETE", "/api/attachments/:id/visits/:id", "Deleted an attachment visit"],
  ["PUT", "/api/attachments/:id/marks", "Entered attachment marks"],
  ["POST", "/api/attachments/:id/release", "Released an attachment result"],
  ["DELETE", "/api/attachments/:id/release", "Took back an attachment result"],
  ["POST", "/api/graduates/:id/follow-ups", "Recorded what a graduate does now"],
  ["DELETE", "/api/graduates/:id/follow-ups/:id", "Deleted an entry about a graduate"],
  ["PUT", "/api/reports/staff/:id", "Changed a staff member's details for the annual return"],
  ["POST", "/api/events", "Added a calendar event"],
  ["PATCH", "/api/events/:id", "Edited a calendar event"],
  ["DELETE", "/api/events/:id", "Deleted a calendar event"],
  ["PUT", "/api/events/:id/dates/:date", "Changed one date of a repeating event"],
  ["DELETE", "/api/events/:id/dates/:date", "Removed one date of a repeating event"],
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
  return actionWords.get(entry.action.replace(/\/$/, "").replace(/\d{4}-\d{2}-\d{2}/, ":date").replace(/(site\/pages\/)[a-z]+/, "$1:page")) ?? entry.action;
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
