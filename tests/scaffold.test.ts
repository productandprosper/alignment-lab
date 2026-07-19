import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createMemDb } from "./helpers/memdb";
import { writeNote, readNotes } from "@/lib/notes/store";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Scaffold / foundation checks (no live cloud required).
 *
 * This app has NO login and needs NO database to run — the generator is
 * entirely client-side. These tests verify: the generator page is wired, no
 * auth surface remains, and the optional Note-store foundation is still sound.
 */
describe("scaffold", () => {
  it("the home page is the no-login blueprint generator", () => {
    const page = readFileSync(join(root, "app/page.tsx"), "utf8");
    expect(page).toMatch(/buildBlueprint/);
    expect(page).toMatch(/Download \.md/);
  });

  it("no auth / Clerk surface remains anywhere", () => {
    expect(existsSync(join(root, "middleware.ts"))).toBe(false);
    expect(existsSync(join(root, "lib/auth.ts"))).toBe(false);
    expect(existsSync(join(root, "app/sign-in"))).toBe(false);
    const layout = readFileSync(join(root, "app/layout.tsx"), "utf8");
    expect(layout).not.toMatch(/clerk/i);
    const pkg = readFileSync(join(root, "package.json"), "utf8");
    expect(pkg).not.toMatch(/@clerk/);
  });

  it("the optional Note-store foundation is still reachable (in-memory Postgres)", async () => {
    const db = createMemDb();
    await writeNote(db, {
      subject_id: "foundation-check",
      subject_kind: "person",
      facet_key: "boot.check",
      value_json: { ok: true },
    });
    const rows = await readNotes(db, { subject_id: "foundation-check" });
    expect(rows).toHaveLength(1);
    expect(rows[0].value_json).toEqual({ ok: true });
  });
});
