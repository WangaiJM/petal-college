// The rules that decide whether a trainee is Competent in a unit. Pure functions, so they can be
// tested on their own. The pass mark, minimum practical mark and grade bands are settings (rules.model.ts).

export const ITEM_TYPES = ["theory", "practical", "oral", "project"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export type Item = { id: string; name: string; type: ItemType; outOf: number; weight: number };

// absent: she did not sit it. No score and not absent: not marked yet.
export type Mark = { score?: number; absent?: boolean };

export type Band = { name: string; min: number };
export type Rules = {
  passMark: number; // overall %
  minPractical: number; // % needed in the practical items on their own; 0 means there is no such rule
  bands: Band[]; // names for a Competent result, e.g. Merit from 65%; may be empty
};

export type Outcome = "competent" | "not-yet-competent";

// A decided result. It is stored with the attempt when released, so that changing the rules or the
// items later never changes a result a trainee has already been given.
export type Result = {
  outcome: Outcome;
  overall: number;
  practical?: number; // left out when the unit has no practical items
  grade?: string;
  reasons: string[]; // why she is not yet competent
  items: { name: string; type: ItemType; outOf: number; weight: number; score?: number; absent?: boolean }[];
};

// Percentages are kept to one decimal place, and the rules are applied to that same figure, so
// what is shown and what is decided always agree.
const round = (value: number) => Math.round((value + Number.EPSILON) * 10) / 10;

// The weighted average of some items, in %. An absence counts as 0.
function average(items: Item[], marks: Map<string, Mark>) {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  const total = items.reduce((sum, item) => sum + ((marks.get(item.id)?.score ?? 0) / item.outOf) * item.weight, 0);
  return round((total / totalWeight) * 100);
}

export const isMarked = (mark: Mark | undefined) => Boolean(mark && (mark.absent || mark.score !== undefined));

// Null while any item is still to be marked: a missing mark is never counted as zero.
export function decide(items: Item[], marks: Map<string, Mark>, rules: Rules): Result | null {
  if (items.length === 0 || items.some((item) => !isMarked(marks.get(item.id)))) return null;

  const overall = average(items, marks);
  const practicalItems = items.filter((item) => item.type === "practical");
  const practical = practicalItems.length > 0 ? average(practicalItems, marks) : undefined;

  const reasons: string[] = [];
  const missed = items.filter((item) => marks.get(item.id)?.absent);
  if (missed.length > 0) reasons.push(`Absent: ${missed.map((item) => item.name).join(", ")}`);
  if (overall < rules.passMark) reasons.push(`Overall mark is below ${rules.passMark}%`);
  if (practical !== undefined && practical < rules.minPractical) reasons.push(`Practical mark is below ${rules.minPractical}%`);

  const competent = reasons.length === 0;
  const band = [...rules.bands].sort((a, b) => b.min - a.min).find((b) => overall >= b.min);
  return {
    outcome: competent ? "competent" : "not-yet-competent",
    overall,
    practical,
    grade: competent ? band?.name : undefined,
    reasons,
    items: items.map((item) => ({
      name: item.name,
      type: item.type,
      outOf: item.outOf,
      weight: item.weight,
      score: marks.get(item.id)?.score,
      absent: marks.get(item.id)?.absent || undefined,
    })),
  };
}
