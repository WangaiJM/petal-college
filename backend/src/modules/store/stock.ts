// How much is in the store and how much is out. Pure functions; cancelled moves never count.
import type { MoveKind } from "./storeMove.model.js";

type Move = { _id: unknown; kind: MoveKind; quantity: number; cancelled: boolean; issue?: unknown };

// Materials may be counted in parts, e.g. 1.25 kg, and adding those up gives tiny errors.
const tidy = (n: number) => Math.round(n * 100) / 100;

// What a move changes in the store. Something lost went out when it was issued.
const effect = (m: Move) => (m.cancelled || m.kind === "lost" ? 0 : m.kind === "issued" ? -m.quantity : m.quantity);

export const inStore = (moves: Move[]) => tidy(moves.reduce((sum, m) => sum + effect(m), 0));

// What of one issue has not come back, and isn't written off as lost.
export function stillOut(issue: Move, moves: Move[]) {
  if (issue.cancelled || issue.kind !== "issued") return 0;
  return tidy(moves.filter((m) => !m.cancelled && String(m.issue) === String(issue._id)).reduce((left, m) => left - m.quantity, issue.quantity));
}

export const totalOut = (moves: Move[]) => tidy(moves.reduce((sum, m) => sum + stillOut(m, moves), 0));
