import type { OfficialEntry, OfficialOutcome, SeriesInfo } from "../../api/types";
import { formatDate } from "../../utils/date";

export const officialOutcomes: { value: OfficialOutcome; label: string }[] = [
  { value: "competent", label: "Competent" },
  { value: "not-yet-competent", label: "Not Yet Competent" },
  { value: "absent", label: "Absent" },
];

// Where an entry has got to: on the college's list, typed into CDACC's portal, or decided.
type Entry = Pick<OfficialEntry, "registeredOn" | "outcome">;
export function entryName({ registeredOn, outcome }: Entry) {
  if (outcome) return officialOutcomes.find((o) => o.value === outcome)?.label ?? outcome;
  return registeredOn ? "Registered" : "To register";
}
export function entryClass({ registeredOn, outcome }: Entry) {
  if (outcome) return `portal-status portal-status--${outcome === "competent" ? "live" : "failed"}`;
  return `portal-status portal-status--${registeredOn ? "scheduled" : "queued"}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// "Closes in 5 days (30 Jun 2027)". `today` comes from the server, so every computer agrees.
export function deadlineText(series: SeriesInfo, today: string) {
  if (series.closes < today) return `Closed ${formatDate(series.closes)}`;
  if (series.opens && series.opens > today) return `Opens ${formatDate(series.opens)}, closes ${formatDate(series.closes)}`;
  const days = Math.round((Date.parse(series.closes) - Date.parse(today)) / DAY_MS);
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return `Closes ${when} (${formatDate(series.closes)})`;
}

// Registration is still open and has two weeks or less to go.
export function closesSoon(series: SeriesInfo, today: string) {
  return series.closes >= today && Date.parse(series.closes) - Date.parse(today) <= 14 * DAY_MS;
}

export function assessmentDates(series: SeriesInfo) {
  if (series.starts && series.ends) return `${formatDate(series.starts)} to ${formatDate(series.ends)}`;
  return series.starts ? `From ${formatDate(series.starts)}` : "";
}

export const certificateKinds: { value: "full" | "partial"; label: string }[] = [
  { value: "full", label: "Full course" },
  { value: "partial", label: "Some units only" },
];
export const certificateKindName = (kind: string) => certificateKinds.find((k) => k.value === kind)?.label ?? kind;

export const checkDetails: { value: string; label: string }[] = [
  { value: "dateOfBirth", label: "Date of birth" },
  { value: "idNumber", label: "ID or birth certificate number" },
  { value: "phone", label: "Phone number" },
  { value: "email", label: "Email address" },
  { value: "kcseGrade", label: "KCSE grade" },
  { value: "photo", label: "Photo" },
  { value: "cdaccRegNo", label: "CDACC registration number" },
];
