import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Strip comments so prose that mentions these fields can't cause a false hit. */
function code(rel: string): string {
  return readFileSync(join(root, rel), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
}

/**
 * Physics-vs-Society conformance for the Note store (T2 acceptance #2).
 *
 * subject_kind and facet_key MUST be `string`, never a TypeScript string-literal
 * union or enum. A union is compiled knowledge of which subjects/facets exist —
 * the Society-in-Physics leak that kills the primitive.
 */
describe("notes physics/society conformance", () => {
  const files = ["lib/notes/types.ts", "lib/notes/store.ts"];

  for (const rel of files) {
    it(`${rel} does not type subject_kind/facet_key as a string-literal union`, () => {
      const src = code(rel);
      // a literal-union annotation looks like  subject_kind: "person" | ...
      expect(src).not.toMatch(/(subject_kind|facet_key)\s*:\s*["']/);
    });
  }

  it("types.ts declares subject_kind and facet_key as plain string", () => {
    const src = code("lib/notes/types.ts");
    expect(src).toMatch(/subject_kind:\s*string/);
    expect(src).toMatch(/facet_key:\s*string/);
  });

  it("the migration does not constrain subject_kind/facet_key to a fixed set", () => {
    const sql = readFileSync(
      join(root, "migrations/0001_notes.sql"),
      "utf8",
    ).toLowerCase();
    // no Postgres enum type and no CHECK-against-a-list on these columns
    expect(sql).not.toMatch(/create\s+type\s+\w*(subject_kind|facet)/);
    expect(sql).toMatch(/subject_kind\s+text/);
    expect(sql).toMatch(/facet_key\s+text/);
  });
});
