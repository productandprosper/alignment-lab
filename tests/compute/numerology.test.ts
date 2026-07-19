import { describe, it, expect } from "vitest";
import {
  reduceKeepMaster,
  lifePathNumber,
  expressionNumber,
  soulUrgeNumber,
  computeNumerology,
} from "@/lib/compute/numerology";

describe("reduceKeepMaster", () => {
  it("reduces multi-digit numbers to a single digit", () => {
    expect(reduceKeepMaster(10)).toBe(1);
    expect(reduceKeepMaster(19)).toBe(1);
    expect(reduceKeepMaster(9)).toBe(9);
    expect(reduceKeepMaster(48)).toBe(3);
  });

  it("preserves master numbers 11, 22, 33", () => {
    expect(reduceKeepMaster(11)).toBe(11);
    expect(reduceKeepMaster(29)).toBe(11); // 2+9 = 11
    expect(reduceKeepMaster(22)).toBe(22);
    expect(reduceKeepMaster(33)).toBe(33);
  });
});

describe("lifePathNumber", () => {
  it("throws on a non-ISO date", () => {
    expect(() => lifePathNumber("01/01/1990")).toThrow(/YYYY-MM-DD/);
  });
});

describe("expression / soul urge", () => {
  it("ignores case, spaces, and punctuation", () => {
    expect(expressionNumber("john")).toBe(expressionNumber("J.O.H.N"));
    expect(expressionNumber("Jane Doe")).toBe(expressionNumber("janedoe"));
  });
});

describe("computeNumerology", () => {
  it("returns all three numbers", () => {
    const r = computeNumerology({ fullName: "Jane Doe", birthDate: "1990-01-01" });
    expect(r).toEqual({ lifePath: 3, expression: 9, soulUrge: 8 });
  });
});
