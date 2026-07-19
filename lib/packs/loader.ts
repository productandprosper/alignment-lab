import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pack } from "./schema";
import { validatePack } from "./validate";

/**
 * The generic pack loader (architecture §9, T3).
 *
 * Walks a directory, reads every `*.json` file, validates its header, and
 * returns the valid packs. It has NO knowledge of any specific pack: it never
 * looks at `pack_id`, never special-cases a lens or a taxonomy. Drop in a
 * brand-new pack the codebase has never seen and it loads all the same.
 *
 * THE DELETE-THE-DEFAULT TEST (§9 acceptance): if the directory is missing or
 * empty, this returns [] and the app still boots. A malformed pack is skipped
 * with a warning — one bad pack from an adversarial source cannot break the
 * app, because a pack can only ever be data (provenance contains the blast
 * radius). Loading is order-stable by filename for deterministic startup.
 */
export async function loadPacks(dir: string): Promise<Pack[]> {
  const files = await listJsonFiles(dir);
  const packs: Pack[] = [];

  for (const file of files) {
    let raw: unknown;
    try {
      raw = JSON.parse(await readFile(file, "utf8"));
    } catch (err) {
      console.warn(`[packs] skip ${file}: not valid JSON (${String(err)})`);
      continue;
    }
    const result = validatePack(raw);
    if (!result.ok) {
      console.warn(`[packs] skip ${file}: ${result.error}`);
      continue;
    }
    packs.push(result.pack);
    console.log(
      `[packs] loaded ${result.pack.pack_type}:${result.pack.pack_id}@${result.pack.version}`,
    );
  }

  return packs;
}

/** Recursively list `*.json` files under dir. Returns [] if dir does not exist. */
async function listJsonFiles(dir: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return []; // missing directory → delete-the-default: boot with zero packs
  }

  const out: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await listJsonFiles(full)));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      out.push(full);
    }
  }
  return out.sort();
}
