// The mark sheet of one unit in one cohort: loading it, saving marks typed on screen, and importing
// them from a CSV file. Both ways of entering marks go through checkRow() and saveRow().
import { ApiError } from "../../utils/ApiError.js";
import { csvToRecords, parseCsv } from "../../utils/csv.js";
import { itemsOf } from "../programmes/unit.model.js";
import { Trainee, hasLeft } from "../trainees/trainee.model.js";
import { Attempt, findAttempts, marksOf, type AttemptRecord } from "./attempt.model.js";
import { decide, isMarked, type Item, type Mark, type Rules } from "./outcome.js";

type Named = { _id: unknown; firstName: string; middleName?: string | null; lastName: string; admissionNo: string; status: string };

export type SheetEntry = { trainee: Named; attempts: AttemptRecord[] }; // attempts in order
export type Sheet = { cohortId: unknown; unitId: unknown; items: Item[]; entries: SheetEntry[] };

// Marks to save for one trainee. Items left out stay as they are; an empty mark clears one.
export type MarksInput = { traineeId: string; marks: Map<string, Mark>; comment?: string };

const latest = (entry: SheetEntry) => entry.attempts.at(-1);
export const personName = (t: Named) => [t.firstName, t.middleName, t.lastName].filter(Boolean).join(" ");

// Everyone in the cohort now. Those who have left are listed only if they were assessed.
export async function loadSheet(cohortId: unknown, unit: { _id: unknown; items?: unknown }): Promise<Sheet> {
  const trainees = (await Trainee.find({ cohort: cohortId } as Record<string, unknown>)
    .select("firstName middleName lastName admissionNo status")
    .sort({ firstName: 1, lastName: 1 })
    .lean()) as unknown as Named[];
  const attempts = await findAttempts({ unit: unit._id, trainee: { $in: trainees.map((t) => t._id) } });
  const entries = trainees
    .map((trainee) => ({ trainee, attempts: attempts.filter((a) => String(a.trainee) === String(trainee._id)) }))
    .filter((entry) => entry.attempts.length > 0 || !hasLeft(entry.trainee.status));
  return { cohortId, unitId: unit._id, items: itemsOf(unit), entries };
}

export function sheetView(sheet: Sheet, rules: Rules) {
  return sheet.entries.map((entry) => {
    const current = latest(entry);
    const marks = marksOf(current);
    return {
      traineeId: String(entry.trainee._id),
      name: personName(entry.trainee),
      admissionNo: entry.trainee.admissionNo,
      hasLeft: hasLeft(entry.trainee.status),
      attemptId: current ? String(current._id) : undefined,
      number: current?.number ?? 1,
      marks: Object.fromEntries(marks),
      comment: current?.comment,
      released: Boolean(current?.releasedAt),
      // The released result, or what it would be if released now. Null while marks are missing.
      result: current?.releasedAt ? current.result : decide(sheet.items, marks, rules),
      earlier: entry.attempts.slice(0, -1).map((a) => ({ number: a.number, result: a.result })),
    };
  });
}

// Why these marks can't be saved, or null.
export function checkRow(sheet: Sheet, entry: SheetEntry, input: MarksInput): string | null {
  if (hasLeft(entry.trainee.status)) return "She has left the college.";
  if (latest(entry)?.releasedAt) return "Her result has been released, so her marks can't be changed.";
  for (const [itemId, mark] of input.marks) {
    const item = sheet.items.find((i) => i.id === itemId);
    if (!item) return "The unit's assessment has changed. Reload the page.";
    if (mark.score === undefined) continue;
    if (!(mark.score >= 0 && mark.score <= item.outOf)) return `${item.name} must be from 0 to ${item.outOf}.`;
    if (!Number.isInteger(mark.score * 2)) return `${item.name} must be a whole or half mark.`;
  }
  return null;
}

const CHANGED = "Someone else changed these marks a moment ago. Reload the page and try again.";

export async function saveRow(sheet: Sheet, entry: SheetEntry, input: MarksInput, userId: unknown) {
  const current = latest(entry);
  const merged = new Map([...marksOf(current), ...input.marks]);
  const marks = [...merged].filter(([, mark]) => isMarked(mark)).map(([item, mark]) => (mark.absent ? { item, absent: true } : { item, score: mark.score }));
  const comment = (input.comment ?? current?.comment) || undefined;
  const isEmpty = marks.length === 0 && !comment;

  if (!current) {
    if (isEmpty) return;
    try {
      await Attempt.create({ trainee: entry.trainee._id, unit: sheet.unitId, cohort: sheet.cohortId, number: 1, marks, comment, enteredBy: userId } as Record<string, unknown>);
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw new ApiError(409, CHANGED);
      throw err;
    }
    return;
  }
  // Only if it is still as it was read, so a release or another person's marks are never undone.
  const unchanged = { _id: current._id, releasedAt: null, updatedAt: current.updatedAt } as Record<string, unknown>;
  if (isEmpty && current.number === 1) {
    if ((await Attempt.deleteOne(unchanged)).deletedCount === 0) throw new ApiError(409, CHANGED);
    return;
  }
  const change = { $set: { marks, enteredBy: userId, ...(comment ? { comment } : {}) }, ...(comment ? {} : { $unset: { comment: 1 } }) };
  if ((await Attempt.updateOne(unchanged, change as Record<string, unknown>)).matchedCount === 0) throw new ApiError(409, CHANGED);
}

// ---------- CSV ----------

// How a column heading or item name is compared: "CAT 1" and "cat_1" are the same (as csvToRecords).
export const columnKey = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
export const FIXED_COLUMNS = ["admission_no", "name", "comment"];

// "" is no change, "A", "ABS" or "Absent" is absent, otherwise a number. Null if it is none of these.
function parseMark(text: string): Mark | "none" | null {
  if (!text) return "none";
  if (/^(a|abs|absent)$/i.test(text)) return { absent: true };
  return /^\d+(\.\d+)?$/.test(text) ? { score: Number(text) } : null;
}

export type MarksImportRow = { line: number; admissionNo: string; name: string; action: "save" | "skip" | "error"; messages: string[] };

// Columns: admission_no, one named after each assessment item, comment. An empty cell changes nothing.
// Rows with a problem are left out and the rest are saved; with dryRun nothing is saved.
export async function importMarks(sheet: Sheet, csv: string, dryRun: boolean, userId: unknown) {
  const records = csvToRecords(parseCsv(csv));
  if (records.length === 0) throw new ApiError(400, "The file has no rows of marks.");
  if (records.length > 1000) throw new ApiError(400, "The file has too many rows. Import at most 1000 at a time.");
  if (!("admission_no" in records[0])) throw new ApiError(400, "The file has no admission_no column. Use the template.");
  const columns = sheet.items.filter((item) => columnKey(item.name) in records[0]);
  if (columns.length === 0) throw new ApiError(400, "The file has no column named after one of this unit's assessments. Use the template.");
  const known = new Set([...FIXED_COLUMNS, ...sheet.items.map((item) => columnKey(item.name))]);
  const unknown = Object.keys(records[0]).filter((key) => !known.has(key));

  const byNumber = new Map(sheet.entries.map((entry) => [entry.trainee.admissionNo, entry]));
  const seen = new Set<string>();
  const rows: MarksImportRow[] = [];
  for (const [index, record] of records.entries()) {
    const admissionNo = record.admission_no.toUpperCase();
    const entry = byNumber.get(admissionNo);
    const row: MarksImportRow = { line: index + 2, admissionNo, name: entry ? personName(entry.trainee) : record.name ?? "", action: "save", messages: [] };
    rows.push(row);
    const error = (message: string) => {
      row.action = "error";
      row.messages.push(message);
    };
    if (!entry) {
      error(admissionNo ? "No trainee in this cohort has this admission number." : "Admission number is missing.");
      continue;
    }
    if (seen.has(admissionNo)) {
      error("She appears more than once in the file.");
      continue;
    }
    seen.add(admissionNo);

    const marks = new Map<string, Mark>();
    for (const item of columns) {
      const text = record[columnKey(item.name)];
      const mark = parseMark(text);
      if (mark === null) error(`${item.name}: "${text}" should be a number, or A for absent.`);
      else if (mark !== "none") marks.set(item.id, mark);
    }
    if (row.action === "error") continue;
    const comment = record.comment || undefined;
    if (comment && comment.length > 500) {
      error("The comment can be at most 500 characters.");
      continue;
    }
    if (marks.size === 0 && !comment) {
      row.action = "skip";
      row.messages.push("No marks in this row.");
      continue;
    }
    const input = { traineeId: String(entry.trainee._id), marks, comment };
    const problem = checkRow(sheet, entry, input);
    if (problem) {
      error(problem);
      continue;
    }
    if (dryRun) continue;
    try {
      await saveRow(sheet, entry, input, userId);
    } catch (err) {
      if (!(err instanceof ApiError)) console.error("Marks import:", err);
      error(err instanceof ApiError ? err.message : "Could not be saved. Check the file again.");
    }
  }
  const count = (action: MarksImportRow["action"]) => rows.filter((r) => r.action === action).length;
  return { dryRun, rows, unknownColumns: unknown, summary: { save: count("save"), skip: count("skip"), error: count("error") } };
}
