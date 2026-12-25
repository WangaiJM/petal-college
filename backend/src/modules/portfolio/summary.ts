// How far a trainee's evidence for one unit has come. Plain functions, so they can be tested alone.
import type { EvidenceStatus } from "./evidence.model.js";

// One line of a unit's checklist, e.g. "Photo of the finished garment".
export type ChecklistItem = { id: string; name: string; note?: string; required: boolean };

type File = { item: unknown; status: EvidenceStatus };

// An item is accepted once one of its files is: a returned file beside it no longer matters.
export function itemStatus(itemId: string, files: File[]): EvidenceStatus | "missing" {
  const own = files.filter((f) => String(f.item) === itemId).map((f) => f.status);
  if (own.includes("accepted")) return "accepted";
  if (own.includes("waiting")) return "waiting";
  return own.length > 0 ? "returned" : "missing";
}

export function summarise(items: ChecklistItem[], files: File[]) {
  const required = items.filter((item) => item.required);
  const missing = required.filter((item) => itemStatus(item.id, files) !== "accepted");
  const waiting = files.filter((f) => f.status === "waiting").length;
  return {
    needed: required.length,
    accepted: required.length - missing.length,
    waiting, // files to check, on optional items too
    // Required items with nothing accepted, and why.
    missing: missing.map((item) => ({ name: item.name, status: itemStatus(item.id, files) })),
    // Every required item is accepted and nothing is left to check. Never true without a checklist.
    complete: items.length > 0 && missing.length === 0 && waiting === 0,
  };
}

// How many more to pick so that `percent` of the trainees are in the sample. At least one is always checked.
export function sampleShortfall(trainees: number, percent: number, already: number) {
  if (trainees === 0) return 0;
  return Math.max(0, Math.max(1, Math.ceil((trainees * percent) / 100)) - already);
}

export function pickRandom<T>(list: T[], count: number): T[] {
  const rest = [...list];
  const picked: T[] = [];
  while (picked.length < count && rest.length > 0) picked.push(...rest.splice(Math.floor(Math.random() * rest.length), 1));
  return picked;
}
