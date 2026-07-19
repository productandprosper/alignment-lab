import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createMemDb } from "./helpers/memdb";
import { writeNote, readNotes } from "@/lib/notes/store";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * T1 scaffold — what is testable WITHOUT live cloud.
 *
 * Live sign-in against Clerk and a live Railway Postgres connection are
 * verified manually (T1 acceptance #2) and in the E2E walkthrough (T14). Here
 * we prove the scaffold's seams are wired and reachable:
 *   - the DB access layer surfaces a clear, actionable error with no config;
 *   - the migrated schema is reachable (writes + reads succeed against pg-mem);
 *   - the signed-in shell and auth seam are present and connected.
 */
describe("scaffold", () => {
  it("getDb throws a clear, actionable error when DATABASE_URL is unset", async () => {
    const { getDb } = await import("@/lib/db");
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      expect(() => getDb()).toThrow(/DATABASE_URL is not set/);
    } finally {
      if (prev !== undefined) process.env.DATABASE_URL = prev;
    }
  });

  it("DB is reachable: the migrated Note schema accepts a write and returns it", async () => {
    const db = createMemDb();
    await writeNote(db, {
      subject_id: "scaffold-check",
      subject_kind: "person",
      facet_key: "boot.check",
      value_json: { ok: true },
    });
    const rows = await readNotes(db, { subject_id: "scaffold-check" });
    expect(rows).toHaveLength(1);
    expect(rows[0].value_json).toEqual({ ok: true });
  });

  it("the signed-in shell and auth seam are present and wired", () => {
    const page = readFileSync(join(root, "app/page.tsx"), "utf8");
    expect(page).toMatch(/UserButton/); // signed-in control
    expect(page).toMatch(/currentActorId/); // reads the current actor

    const authSrc = readFileSync(join(root, "lib/auth.ts"), "utf8");
    expect(authSrc).toMatch(/export async function currentActorId/);
    expect(authSrc).toMatch(/export async function isSignedIn/);
  });
});
