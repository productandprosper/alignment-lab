import { type Pack, isPackType } from "./schema";

/**
 * The conformance validator (architecture §9, T3).
 *
 * Validates ONLY the self-describing header shape — pack_type is one of the
 * five mechanisms, pack_id and version are non-empty strings, body is present.
 * It does NOT understand what any specific pack means; that is the whole point.
 * There is no per-pack_id knowledge here.
 */

export type ValidationResult =
  | { ok: true; pack: Pack }
  | { ok: false; error: string };

export function validatePack(raw: unknown): ValidationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "pack is not a JSON object" };
  }
  const r = raw as Record<string, unknown>;

  if (!isPackType(r.pack_type)) {
    return {
      ok: false,
      error: `pack_type must be one of lens|prompt|taxonomy|render|config, got ${JSON.stringify(
        r.pack_type,
      )}`,
    };
  }
  if (typeof r.pack_id !== "string" || r.pack_id.length === 0) {
    return { ok: false, error: "pack_id must be a non-empty string" };
  }
  if (typeof r.version !== "string" || r.version.length === 0) {
    return { ok: false, error: "version must be a non-empty string" };
  }
  if (!("body" in r)) {
    return { ok: false, error: "pack is missing a body" };
  }
  if (
    r.declares !== undefined &&
    (typeof r.declares !== "object" ||
      r.declares === null ||
      Array.isArray(r.declares))
  ) {
    return { ok: false, error: "declares, if present, must be an object" };
  }

  return {
    ok: true,
    pack: {
      pack_type: r.pack_type,
      pack_id: r.pack_id,
      version: r.version,
      declares: r.declares as Record<string, unknown> | undefined,
      body: r.body,
    },
  };
}
