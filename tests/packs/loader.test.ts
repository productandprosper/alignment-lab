import { describe, it, expect } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadPacks } from "@/lib/packs/loader";
import { validatePack } from "@/lib/packs/validate";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

describe("pack loader", () => {
  it("loads a valid pack by its self-describing header", async () => {
    const packs = await loadPacks(join(fixtures, "packs-good"));
    const lens = packs.find((p) => p.pack_id === "sample-lens");
    expect(lens).toBeDefined();
    expect(lens?.pack_type).toBe("lens");
    expect(lens?.version).toBe("v1");
  });

  it("rejects a malformed pack: bad pack_type", () => {
    const r = validatePack({
      pack_type: "astrology",
      pack_id: "x",
      version: "v1",
      body: {},
    });
    expect(r.ok).toBe(false);
  });

  it("rejects a malformed pack: missing body", () => {
    const r = validatePack({ pack_type: "lens", pack_id: "x", version: "v1" });
    expect(r.ok).toBe(false);
  });

  it("rejects a malformed pack: empty pack_id", () => {
    const r = validatePack({
      pack_type: "lens",
      pack_id: "",
      version: "v1",
      body: {},
    });
    expect(r.ok).toBe(false);
  });

  it("DELETE-THE-DEFAULT: a missing pack directory returns [] and never throws", async () => {
    const packs = await loadPacks(join(fixtures, "does-not-exist"));
    expect(packs).toEqual([]);
  });

  it("skips a malformed pack file but still loads the valid siblings", async () => {
    const packs = await loadPacks(join(fixtures, "packs-mixed"));
    expect(packs.map((p) => p.pack_id)).toContain("mixed-good");
    expect(packs.some((p) => p.pack_id === "mixed-bad")).toBe(false);
  });
});
