import { describe, it, expect } from "vitest";
import {
  lifePathNumber,
  expressionNumber,
  soulUrgeNumber,
} from "@/lib/compute/numerology";

/**
 * Golden values — fixed inputs to exact expected numbers. If the arithmetic
 * ever drifts, these break. Hand-computed:
 *   1990-01-01 → month 1, day 1, year 1990→1  → 1+1+1 = 3
 *   2000-11-22 → month 11(master), day 22(master), year 2000→2 → 11+22+2 = 35 → 8
 *   JOHN → J1 O6 H8 N5 = 20 → 2 ; vowels O6 → 6
 *   JANE DOE → 1+1+5+5+4+6+5 = 27 → 9 ; vowels A1 E5 O6 E5 = 17 → 8
 */
describe("numerology golden values", () => {
  it("life path", () => {
    expect(lifePathNumber("1990-01-01")).toBe(3);
    expect(lifePathNumber("2000-11-22")).toBe(8);
  });

  it("expression", () => {
    expect(expressionNumber("JOHN")).toBe(2);
    expect(expressionNumber("Jane Doe")).toBe(9);
  });

  it("soul urge", () => {
    expect(soulUrgeNumber("JOHN")).toBe(6);
    expect(soulUrgeNumber("Jane Doe")).toBe(8);
  });
});
