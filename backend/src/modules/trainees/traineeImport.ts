// Bulk import of trainees from a CSV file (the template is downloadable on the Import page).
//
// Every row is checked first. With dryRun the checks are returned as a preview and nothing is saved;
// without it, the rows that passed are saved. Trainees already in the system are skipped, never
// overwritten. With createLogins each new trainee gets a login and her own temporary password, which
// is in the answer once and stored nowhere.
//
// Columns: admission_no, first_name, last_name are required. Optional: middle_name, cohort (its name on
// the Cohorts page), date_of_birth, id_type, id_number, kcse_grade, disability, phone, email, admission_date,
// cdacc_reg_no, contact_name, contact_phone, sponsor
import { z } from "zod";
import { ApiError } from "../../utils/ApiError.js";
import { csvToRecords, parseCsv } from "../../utils/csv.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { User } from "../users/user.model.js";
import { ID_TYPES, KCSE_GRADES, Trainee } from "./trainee.model.js";
import { createLogin, linkExistingLogin } from "./traineeLogin.js";

const REQUIRED_COLUMNS = ["admission_no", "first_name", "last_name"];
const MAX_ROWS = 500; // each new login takes a moment to make

export type ImportRow = {
  line: number; // row in the spreadsheet, counting the header as 1
  admissionNo: string;
  name: string;
  cohort: string;
  action: "create" | "skip" | "error";
  messages: string[];
  password?: string;
};

// Accepts 2005-03-25, 25/03/2005 and 25-03-2005 (day first, as used in Kenya). Gives YYYY-MM-DD.
export function parseDate(value: string) {
  const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dayFirst = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!iso && !dayFirst) return null;
  const [year, month, day] = iso ? [iso[1], iso[2], iso[3]] : [dayFirst![3], dayFirst![2], dayFirst![1]];
  const text = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return z.iso.date().safeParse(text).success ? text : null; // refuses 31/02
}

// Excel drops the first 0 of a phone number: 712345678 becomes 0712345678 again.
export function fixPhone(value: string) {
  return /^[17]\d{8}$/.test(value) ? `0${value}` : value;
}

// "ID", "National ID", "Birth cert", "birth certificate", "Passport". Empty means national ID.
function parseIdType(value: string): (typeof ID_TYPES)[number] | null {
  const typed = value.toLowerCase();
  if (!typed || typed === "id" || typed.startsWith("national")) return "national-id";
  if (typed.startsWith("birth")) return "birth-certificate";
  if (typed.startsWith("passport")) return "passport";
  return null;
}

export async function importTrainees(csv: string, createLogins: boolean, dryRun: boolean) {
  const records = csvToRecords(parseCsv(csv));
  if (records.length === 0) throw new ApiError(400, "The file has no trainee rows.");
  if (records.length > MAX_ROWS) {
    throw new ApiError(400, `The file has ${records.length} rows. Import at most ${MAX_ROWS} at a time.`);
  }
  const missing = REQUIRED_COLUMNS.filter((column) => !(column in records[0]));
  if (missing.length > 0) {
    throw new ApiError(400, `The file is missing these columns: ${missing.join(", ")}. Use the template.`);
  }

  // Load everything the checks need up front, instead of one query per row.
  type CohortRecord = { _id: unknown; intakeMonth: number; intakeYear: number; group?: string; programme: { code: string } | null };
  const cohorts = (await Cohort.find().populate("programme", "code").lean()) as unknown as CohortRecord[];
  const cohortByName = new Map(cohorts.map((c) => [cohortName(c, c.programme?.code ?? "").toUpperCase(), c]));
  const numbers = records.map((r) => r.admission_no.toUpperCase());
  const taken = new Set((await Trainee.find({ admissionNo: { $in: numbers } }).select("admissionNo").lean()).map((t) => t.admissionNo));
  const users = await User.find({ admissionNo: { $in: numbers } }).select("admissionNo role").lean();
  const roleByNumber = new Map(users.map((u) => [u.admissionNo, u.role]));
  const seen = new Set<string>();

  const rows: ImportRow[] = [];
  for (const [index, r] of records.entries()) {
    const text = (column: string) => r[column] ?? ""; // the optional columns may be missing
    const admissionNo = numbers[index];
    const row: ImportRow = {
      line: index + 2,
      admissionNo,
      name: [r.first_name, text("middle_name"), r.last_name].filter(Boolean).join(" "),
      cohort: text("cohort"),
      action: "create",
      messages: [],
    };
    rows.push(row);
    const error = (message: string) => {
      row.action = "error";
      row.messages.push(message);
    };

    if (!admissionNo) {
      error("Admission number is missing.");
      continue;
    }
    if (seen.has(admissionNo)) {
      error("This admission number appears more than once in the file.");
      continue;
    }
    seen.add(admissionNo);
    if (taken.has(admissionNo)) {
      row.action = "skip";
      row.messages.push("Already in the system. Edit the record instead.");
      continue;
    }

    if (!r.first_name) error("First name is missing.");
    if (!r.last_name) error("Last name is missing.");
    const cohort = cohortByName.get(row.cohort.replace(/\s+/g, " ").toUpperCase());
    if (row.cohort && !cohort) error(`There is no cohort called "${row.cohort}". Copy the name from the Cohorts page.`);

    const dates: Record<string, string | undefined> = {};
    for (const [column, label] of [["date_of_birth", "Date of birth"], ["admission_date", "Admission date"]]) {
      if (!text(column)) continue;
      dates[column] = parseDate(text(column)) ?? undefined;
      if (!dates[column]) error(`${label} "${text(column)}" is not a valid date. Use DD/MM/YYYY.`);
    }
    if (dates.date_of_birth && dates.date_of_birth >= new Date().toISOString().slice(0, 10)) error("The date of birth must be in the past.");

    const idType = parseIdType(text("id_type"));
    if (!idType) error(`ID type "${text("id_type")}" should be National ID, Birth certificate or Passport.`);
    const kcseGrade = KCSE_GRADES.find((grade) => grade === text("kcse_grade").toUpperCase());
    if (text("kcse_grade") && !kcseGrade) error(`KCSE grade "${text("kcse_grade")}" is not a grade from A to E.`);
    const disability = text("disability").toLowerCase();
    if (disability && disability !== "yes" && disability !== "no") error(`Disability "${text("disability")}" should be Yes, No or empty.`);
    const email = text("email").toLowerCase();
    if (email && !z.email().safeParse(email).success) error(`Email "${email}" is not valid.`);
    const loginRole = roleByNumber.get(admissionNo);
    if (loginRole && loginRole !== "trainee") error("Another login already uses this admission number.");

    if (row.action === "error" || dryRun) continue;
    try {
      const trainee = await Trainee.create({
        admissionNo,
        firstName: r.first_name,
        middleName: text("middle_name") || undefined,
        lastName: r.last_name,
        cohort: cohort?._id,
        dateOfBirth: dates.date_of_birth,
        admissionDate: dates.admission_date,
        idType: text("id_number") ? idType : undefined,
        idNumber: text("id_number") || undefined,
        kcseGrade,
        disability: disability || undefined,
        phone: fixPhone(text("phone")) || undefined,
        email: email || undefined,
        cdaccRegNo: text("cdacc_reg_no") || undefined,
        contactName: text("contact_name") || undefined,
        contactPhone: fixPhone(text("contact_phone")) || undefined,
        sponsor: text("sponsor") || undefined,
      } as Record<string, unknown>);
      if (await linkExistingLogin(trainee)) row.messages.push("Joined to the login that already had this number.");
      else if (createLogins) row.password = await createLogin(trainee, false, 8);
    } catch (err) {
      // E.g. someone added the same trainee a moment ago. The other rows still go in.
      console.error("Trainee import:", err);
      if (await Trainee.exists({ admissionNo })) row.messages.push("Added, but the login could not be made. Create it on the record.");
      else error("Could not be saved. Check the file again.");
    }
  }

  const count = (action: ImportRow["action"]) => rows.filter((row) => row.action === action).length;
  return { dryRun, rows, summary: { create: count("create"), skip: count("skip"), error: count("error") } };
}
