import type { AttendanceStatus, AttendanceTally } from "../../api/types";

// In the order shown. Keep in step with the backend's register.model.ts.
export const attendanceStatuses: { value: AttendanceStatus; label: string }[] = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "absent", label: "Absent" },
  { value: "excused", label: "Excused" },
];
export const statusLabel = (status: AttendanceStatus) => attendanceStatuses.find((s) => s.value === status)?.label ?? status;

const statusColours: Record<AttendanceStatus, string> = { present: "live", late: "scheduled", absent: "failed", excused: "queued" };
export const statusClass = (status: AttendanceStatus) => `portal-status portal-status--${statusColours[status]}`;

export const attendedText = (t: AttendanceTally) => `${t.present + t.late} of ${t.sessions} attended`;
export const isLow = (t: AttendanceTally, minPercent: number) => t.percent !== null && t.percent < minPercent;

// "Mon, 4 Jan 2027"
export const dayName = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

// The address of one session's register.
export function registerPath(s: { cohortId: string; unitId: string; date: string; start: string; end: string }) {
  const { cohortId, unitId, date, start, end } = s;
  return `/portal/attendance/register?${new URLSearchParams({ cohortId, unitId, date, start, end })}`;
}
