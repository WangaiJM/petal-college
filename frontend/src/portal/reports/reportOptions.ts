// Choices and helpers for the reports. Keep the choices in step with backend staffDetail.model.ts.
import { API_BASE } from "../../api/client";
import type { ReportTableData, StaffDetail } from "../../api/types";
import type { User } from "../../auth/authContext";
import { csvValue, downloadFile } from "../../utils/files";
import { canAnnounceToEveryone } from "../announcements/announcementOptions";
import { managesFees } from "../fees/feeOptions";

// Admins and the principal, as isPrincipal() in the backend's middleware/auth.ts.
export const seesReturn = (user: User | null) => canAnnounceToEveryone(user);
// The bursar gets the fees part only.
export const seesReports = (user: User | null) => seesReturn(user) || managesFees(user);

export const reportPdfUrl = (year: number) => `${API_BASE}/reports/report.pdf?year=${year}`;
export const returnPdfUrl = (year: number) => `${API_BASE}/reports/return.pdf?year=${year}`;

export const cellText = (value: string | number) => (typeof value === "number" ? value.toLocaleString("en-KE") : value);

export function downloadTable(table: ReportTableData, year: number) {
  const rows = [[table.first, "", ...table.columns], ...table.rows.map((row) => [row.label, row.small ?? "", ...row.cells])];
  if (table.total) rows.push(["Total", "", ...table.total]);
  downloadFile(`${table.id}-${year}.csv`, rows.map((row) => row.map(csvValue).join(",")).join("\r\n"), "text/csv");
}

export const genders: { value: StaffDetail["gender"]; label: string }[] = [
  { value: "", label: "Not known" },
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
];
export const qualifications: { value: string; label: string }[] = [
  { value: "", label: "Not known" },
  { value: "certificate", label: "Certificate" },
  { value: "diploma", label: "Diploma" },
  { value: "higher-diploma", label: "Higher diploma" },
  { value: "degree", label: "Degree" },
  { value: "masters", label: "Master's" },
  { value: "phd", label: "PhD" },
];
export const yesNo: { value: StaffDetail["disability"]; label: string }[] = [
  { value: "", label: "Not known" },
  { value: "no", label: "No" },
  { value: "yes", label: "Yes" },
];
