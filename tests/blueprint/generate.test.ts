import { describe, it, expect } from "vitest";
import {
  buildBlueprint,
  blueprintToMarkdown,
  generateBlueprintMarkdown,
  blueprintFilename,
} from "@/lib/blueprint/generate";

describe("blueprint generation", () => {
  it("builds three sections with numbers and copy", () => {
    const bp = buildBlueprint({ fullName: "Jane Doe", birthDate: "1990-01-01" });
    expect(bp.name).toBe("Jane Doe");
    expect(bp.sections.map((s) => s.facet)).toEqual([
      "lifePath",
      "expression",
      "soulUrge",
    ]);
    expect(bp.sections[0].number).toBe(3); // life path
    for (const s of bp.sections) {
      expect(s.text.length).toBeGreaterThan(0);
      expect(s.essence.length).toBeGreaterThan(0);
    }
  });

  it("renders Markdown with a heading, the numbers, and a wellbeing framing (no verdict)", () => {
    const md = generateBlueprintMarkdown({
      fullName: "Jane Doe",
      birthDate: "1990-01-01",
    });
    expect(md).toContain("# Jane Doe — Your Blueprint");
    expect(md).toMatch(/Life Path — 3/);
    expect(md).toMatch(/a mirror, not a verdict/i);
    expect(md).toContain("Born 1990-01-01");
  });

  it("is deterministic — same input, identical file", () => {
    const input = { fullName: "Sam Rivera", birthDate: "1985-07-19" };
    expect(generateBlueprintMarkdown(input)).toBe(
      generateBlueprintMarkdown(input),
    );
  });

  it("falls back to a safe filename", () => {
    expect(blueprintFilename("Jane Doe")).toBe("jane-doe-blueprint.md");
    expect(blueprintFilename("  ")).toBe("blueprint-blueprint.md");
    expect(blueprintFilename("José!! Ω")).toBe("jos-blueprint.md");
  });

  it("does not leak trademarked system names into the copy (F6)", () => {
    const md = generateBlueprintMarkdown({
      fullName: "Jane Doe",
      birthDate: "1990-01-01",
    }).toLowerCase();
    for (const banned of ["human design", "gene keys", "enneagram"]) {
      expect(md).not.toContain(banned);
    }
  });

  it("handles an empty name without crashing", () => {
    const bp = buildBlueprint({ fullName: "", birthDate: "1990-01-01" });
    expect(bp.name).toBe("You");
    expect(blueprintToMarkdown(bp)).toContain("# You — Your Blueprint");
  });
});
