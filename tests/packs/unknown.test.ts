import { describe, it, expect } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadPacks } from "@/lib/packs/loader";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

/**
 * Adversarial (T3): a pack whose body shape the codebase has never seen must
 * load intact. This proves the loader has ZERO compiled knowledge of pack
 * contents — the whole point of the Society boundary. Drop in a brand-new lens
 * tomorrow and it is available with no engine change.
 */
describe("pack loader — unknown pack shapes", () => {
  it("loads an unknown-shaped lens pack and preserves its novel body", async () => {
    const packs = await loadPacks(join(fixtures, "packs-unknown"));
    const p = packs.find((x) => x.pack_id === "never-seen");
    expect(p).toBeDefined();
    expect(p?.pack_type).toBe("lens");
    expect(p?.version).toBe("v7");
    expect(p?.body).toEqual({
      shape: "the-codebase-has-never-seen-this",
      nested: { a: [1, 2, 3] },
      weird: "∆∫≈",
    });
    expect(p?.declares).toEqual({ invented_tomorrow: true });
  });
});
