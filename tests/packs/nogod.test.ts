import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function code(rel: string): string {
  return readFileSync(join(root, rel), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
}

/**
 * Physics-vs-Society conformance for the pack loader (T3 acceptance #2).
 *
 * The loader MAY branch on pack_type (the five mechanisms are Physics). It MUST
 * NEVER branch on pack_id — which specific lens/taxonomy — that is Society. This
 * grep catches `pack_id === "…"`, `pack_id == "…"`, and `switch (pack_id)`.
 */
describe("packs physics/society conformance", () => {
  const files = [
    "lib/packs/loader.ts",
    "lib/packs/validate.ts",
    "lib/packs/schema.ts",
  ];

  for (const rel of files) {
    it(`${rel} never branches on a specific pack_id`, () => {
      const src = code(rel);
      expect(src).not.toMatch(/switch\s*\(\s*pack_id\b/);
      expect(src).not.toMatch(/pack_id\s*={2,3}(?!=)/); // == or === (not !==)
    });
  }
});
