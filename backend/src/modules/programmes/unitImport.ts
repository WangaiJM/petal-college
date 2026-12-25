// Bulk import of units from a CSV file (the template is downloadable on the Import page).
//
// Every row is checked first. With dryRun the checks are returned as a preview and nothing is
// saved; without it, the rows that passed are saved. Units already in the system are skipped,
// never overwritten.
//
// Columns: programme_code, unit_code, unit_name, unit_type, module (1 if empty), hours (optional)
import { ApiError } from "../../utils/ApiError.js";
import { csvToRecords, parseCsv } from "../../utils/csv.js";
import { Programme } from "./programme.model.js";
import { UNIT_KINDS, Unit } from "./unit.model.js";

const REQUIRED_COLUMNS = ["programme_code", "unit_code", "unit_name", "unit_type"];
const MAX_ROWS = 2000;

export type ImportRow = {
  line: number; // row in the spreadsheet, counting the header as 1
  programmeCode: string;
  code: string;
  name: string;
  action: "create" | "skip" | "error";
  messages: string[];
};

// "Core", "CORE UNIT" and "core competency" all mean core.
function parseKind(value: string) {
  return UNIT_KINDS.find((kind) => value.toLowerCase().startsWith(kind)) ?? null;
}

// A whole number of at least 1, or null.
function parseCount(value: string) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 ? number : null;
}

export async function importUnits(csv: string, dryRun: boolean) {
  const records = csvToRecords(parseCsv(csv));
  if (records.length === 0) throw new ApiError(400, "The file has no unit rows.");
  if (records.length > MAX_ROWS) {
    throw new ApiError(400, `The file has ${records.length} rows. Import at most ${MAX_ROWS} at a time.`);
  }
  const missing = REQUIRED_COLUMNS.filter((column) => !(column in records[0]));
  if (missing.length > 0) {
    throw new ApiError(400, `The file is missing these columns: ${missing.join(", ")}. Use the template.`);
  }

  // Load everything the checks need up front, instead of one query per row.
  const programmes = new Map((await Programme.find().lean()).map((p) => [p.code, p]));
  const taken = new Set((await Unit.find().select("programme code").lean()).map((u) => `${u.programme}|${u.code}`));
  const seen = new Set<string>();

  const rows: ImportRow[] = [];
  for (const [index, r] of records.entries()) {
    const programmeCode = r.programme_code.toUpperCase();
    const code = r.unit_code.toUpperCase();
    const row: ImportRow = { line: index + 2, programmeCode, code, name: r.unit_name, action: "create", messages: [] };
    rows.push(row);
    const error = (message: string) => {
      row.action = "error";
      row.messages.push(message);
    };

    const programme = programmes.get(programmeCode);
    if (!programme) {
      error(programmeCode ? `There is no programme with the code ${programmeCode}.` : "Programme code is missing.");
      continue;
    }
    if (!code) {
      error("Unit code is missing.");
      continue;
    }
    const key = `${programme._id}|${code}`;
    if (seen.has(key)) {
      error("This unit appears more than once in the file.");
      continue;
    }
    seen.add(key);
    if (taken.has(key)) {
      row.action = "skip";
      row.messages.push("Already in the system. Edit it on the programme's page instead.");
      continue;
    }

    if (code.length > 40) error("The unit code can be at most 40 characters.");
    if (r.unit_name.length < 2) error("Unit name is missing.");
    const kind = parseKind(r.unit_type);
    if (!kind) error(`Unit type "${r.unit_type}" should be Basic, Common or Core.`);
    const moduleNumber = r.module ? parseCount(r.module) : 1;
    if (!moduleNumber) error(`Module "${r.module}" should be a number, e.g. 1.`);
    else if (moduleNumber > programme.modules.length) error(`${programme.name} has no module ${moduleNumber}.`);
    const hours = r.hours ? parseCount(r.hours) : undefined;
    if (hours === null || (hours && hours > 5000)) error(`Hours "${r.hours}" should be a whole number.`);

    if (row.action === "error" || dryRun || !kind || !moduleNumber) continue;
    try {
      await Unit.create({ programme: programme._id, code, name: r.unit_name, kind, moduleNumber, hours: hours ?? undefined });
    } catch (err) {
      // E.g. someone added the same unit a moment ago. The other rows still go in.
      console.error("Unit import:", err);
      error("Could not be saved. Check the file again.");
    }
  }

  const count = (action: ImportRow["action"]) => rows.filter((row) => row.action === action).length;
  return { dryRun, rows, summary: { create: count("create"), skip: count("skip"), error: count("error") } };
}
