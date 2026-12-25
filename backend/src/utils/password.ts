import { randomInt } from "node:crypto";

// No 0/O, 1/l/I: these passwords are read off paper.
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";

// A random temporary password, e.g. "kx7mp-q4hvt". Everyone gets their own: admission numbers are
// easy to guess, so a shared one would let trainees open each other's accounts.
export function temporaryPassword() {
  const part = () => Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  return `${part()}-${part()}`;
}
