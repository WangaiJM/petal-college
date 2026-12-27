// Who was at the college in a year. Pure functions.

export type Stay = { from?: string; until?: string; ended: boolean };

type Person = { status: string; admissionDate?: string; completedOn?: string; leftOn?: string };
type Intake = { intakeMonth: number; intakeYear: number };

// From her admission, or else the start of her cohort's intake, until she completed or left.
export function stayOf(t: Person, cohort: Intake | undefined): Stay {
  const from = t.admissionDate ?? (cohort && `${cohort.intakeYear}-${String(cohort.intakeMonth).padStart(2, "0")}-01`);
  if (t.status === "completed") return { from, until: t.completedOn, ended: true };
  if (t.status === "withdrawn") return { from, until: t.leftOn, ended: true };
  return { from, ended: false };
}

// Without a day she came, or the day she went, no year can count her.
export const isDated = (stay: Stay) => Boolean(stay.from && (!stay.ended || stay.until));

// The year's last day, or today while the year is still running.
export const lastDayOf = (year: number, today: string) => (`${year}-12-31` < today ? `${year}-12-31` : today);

export const wasEnrolled = (stay: Stay, year: number, asOf: string) => isDated(stay) && stay.from! <= asOf && (!stay.until || stay.until >= `${year}-01-01`);
export const cameIn = (stay: Stay, year: number, asOf: string) => isDated(stay) && stay.from!.startsWith(`${year}-`) && stay.from! <= asOf;
export const endedIn = (stay: Stay, year: number, asOf: string) => isDated(stay) && Boolean(stay.until?.startsWith(`${year}-`)) && stay.until! <= asOf;
export const wasHereOn = (stay: Stay, day: string) => isDated(stay) && stay.from! <= day && (!stay.until || stay.until > day);

export const AGE_BANDS = ["Under 18", "18 to 24", "25 to 34", "35 and over", "Not known"];
export function ageBand(dateOfBirth: string | undefined, day: string) {
  if (!dateOfBirth) return "Not known";
  const age = Number(day.slice(0, 4)) - Number(dateOfBirth.slice(0, 4)) - (day.slice(5) < dateOfBirth.slice(5) ? 1 : 0);
  if (age < 18) return "Under 18";
  if (age < 25) return "18 to 24";
  return age < 35 ? "25 to 34" : "35 and over";
}

// Rounded down, as everywhere. "–" when there is nothing to take a share of.
export const share = (part: number, whole: number) => (whole === 0 ? "–" : `${Math.floor((part * 100) / whole)}%`);

// One table of a report, the same shape for the page, the CSV file and the PDF.
export type ReportRow = { label: string; small?: string; cells: (string | number)[] };
export type ReportTable = { id: string; title: string; note?: string; first: string; columns: string[]; rows: ReportRow[]; total?: (string | number)[] };

// The total of each column of numbers.
export const totalOf = (rows: ReportRow[]) => (rows[0]?.cells ?? []).map((_, i) => rows.reduce((sum, row) => sum + Number(row.cells[i]), 0));
