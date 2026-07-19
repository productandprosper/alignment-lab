import { describe, it, expect } from "vitest";
import { createMemDb } from "../helpers/memdb";
import { writeNote, readNotes, retractNote } from "@/lib/notes/store";

const base = { subject_id: "s", subject_kind: "person" } as const;

describe("note store", () => {
  it("writes a Note then reads it back with full provenance", async () => {
    const db = createMemDb();
    const written = await writeNote(db, {
      ...base,
      facet_key: "trait.curiosity",
      value_json: { level: "high" },
      lens_id: "some-lens",
      lens_version: "v1",
      signal_id: "sig-1",
      confidence: 0.8,
    });
    expect(written.id).toBeTruthy();
    expect(written.retracted_at).toBeNull();

    const read = await readNotes(db, { subject_id: "s" });
    expect(read).toHaveLength(1);
    expect(read[0].facet_key).toBe("trait.curiosity");
    expect(read[0].value_json).toEqual({ level: "high" });
    expect(read[0].lens_id).toBe("some-lens");
    expect(read[0].lens_version).toBe("v1");
    expect(read[0].signal_id).toBe("sig-1");
    expect(read[0].confidence).toBeCloseTo(0.8);
  });

  it("retract hides from default reads; audit reads still show the tombstone", async () => {
    const db = createMemDb();
    const n = await writeNote(db, { ...base, facet_key: "f", value_json: 1 });

    const retracted = await retractNote(db, n.id);
    expect(retracted?.retracted_at).toBeTruthy();

    expect(await readNotes(db, { subject_id: "s" })).toHaveLength(0);

    const audit = await readNotes(db, { subject_id: "s", includeRetracted: true });
    expect(audit).toHaveLength(1);
    expect(audit[0].id).toBe(n.id);
    expect(audit[0].retracted_at).toBeTruthy();
    // content is never mutated by retraction
    expect(audit[0].value_json).toBe(1);
  });

  it("filters by facet_key without touching other facets", async () => {
    const db = createMemDb();
    await writeNote(db, { ...base, facet_key: "a", value_json: "x" });
    await writeNote(db, { ...base, facet_key: "b", value_json: "y" });
    const onlyA = await readNotes(db, { subject_id: "s", facet_key: "a" });
    expect(onlyA).toHaveLength(1);
    expect(onlyA[0].value_json).toBe("x");
  });

  it("retracting a missing or already-retracted Note returns null (idempotent)", async () => {
    const db = createMemDb();
    const missing = await retractNote(
      db,
      "00000000-0000-0000-0000-000000000000",
    );
    expect(missing).toBeNull();

    const n = await writeNote(db, { ...base, facet_key: "f", value_json: 1 });
    expect(await retractNote(db, n.id)).not.toBeNull();
    expect(await retractNote(db, n.id)).toBeNull(); // second retract is a no-op
  });

  it("stores an unheard-of subject_kind and facet_key unchanged (no interpretation)", async () => {
    const db = createMemDb();
    await writeNote(db, {
      subject_id: "brand-9",
      subject_kind: "sourdough-starter", // a kind the engine has never seen
      facet_key: "x.²·never-defined",
      value_json: { a: 1 },
    });
    const read = await readNotes(db, { subject_id: "brand-9" });
    expect(read[0].subject_kind).toBe("sourdough-starter");
    expect(read[0].facet_key).toBe("x.²·never-defined");
  });

  it("reads are oldest-first for deterministic ordering", async () => {
    const db = createMemDb();
    await writeNote(db, {
      ...base,
      facet_key: "first",
      value_json: 1,
      observed_at: "2020-01-01T00:00:00.000Z",
    });
    await writeNote(db, {
      ...base,
      facet_key: "second",
      value_json: 2,
      observed_at: "2021-01-01T00:00:00.000Z",
    });
    const read = await readNotes(db, { subject_id: "s" });
    expect(read.map((n) => n.facet_key)).toEqual(["first", "second"]);
  });
});
