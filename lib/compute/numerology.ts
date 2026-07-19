/**
 * Numerology computation — our own arithmetic (architecture §10, legally clean).
 *
 * Pure math over a name and a birth date. No third-party charting library, no
 * trademarked terms, no external calls. Runs anywhere (browser or server), needs
 * no database and no account. The *meaning* of each number lives separately in
 * lib/blueprint/meanings.ts — math here, interpretation there.
 */

export interface NumerologyInput {
  fullName: string;
  /** ISO date, "YYYY-MM-DD". */
  birthDate: string;
}

export interface NumerologyResult {
  /** How you are wired to move through life (from the birth date). */
  lifePath: number;
  /** The gifts you are here to use (from all letters of the name). */
  expression: number;
  /** What your heart actually wants (from the vowels of the name). */
  soulUrge: number;
}

/** Master numbers are not reduced further. */
const MASTERS = new Set([11, 22, 33]);
const VOWELS = new Set(["A", "E", "I", "O", "U"]);

function sumDigits(n: number): number {
  let s = 0;
  let x = Math.abs(n);
  while (x > 0) {
    s += x % 10;
    x = Math.floor(x / 10);
  }
  return s;
}

/** Reduce to a single digit, preserving master numbers 11/22/33. */
export function reduceKeepMaster(n: number): number {
  let x = n;
  while (x > 9 && !MASTERS.has(x)) x = sumDigits(x);
  return x;
}

/** Pythagorean letter value: A=1..I=9, J=1..R=9, S=1..Z=8. Non-letters = 0. */
function letterValue(ch: string): number {
  const code = ch.charCodeAt(0) - 65; // 'A' = 65
  if (code < 0 || code > 25) return 0;
  return (code % 9) + 1;
}

export function lifePathNumber(birthDate: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
  if (!m) {
    throw new Error(`birthDate must be YYYY-MM-DD, got "${birthDate}"`);
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const combined =
    reduceKeepMaster(month) + reduceKeepMaster(day) + reduceKeepMaster(year);
  return reduceKeepMaster(combined);
}

export function expressionNumber(fullName: string): number {
  const letters = fullName.toUpperCase().replace(/[^A-Z]/g, "");
  let sum = 0;
  for (const ch of letters) sum += letterValue(ch);
  return reduceKeepMaster(sum);
}

export function soulUrgeNumber(fullName: string): number {
  const letters = fullName.toUpperCase().replace(/[^A-Z]/g, "");
  let sum = 0;
  for (const ch of letters) if (VOWELS.has(ch)) sum += letterValue(ch);
  return reduceKeepMaster(sum);
}

export function computeNumerology(input: NumerologyInput): NumerologyResult {
  return {
    lifePath: lifePathNumber(input.birthDate),
    expression: expressionNumber(input.fullName),
    soulUrge: soulUrgeNumber(input.fullName),
  };
}
