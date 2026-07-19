/**
 * The pack format (Society boundary, architecture §9).
 *
 * A pack is a versioned JSON document with a self-describing header. The engine
 * loads a pack by reading that header and has NO compiled knowledge of any
 * specific pack.
 *
 * The ONE sanctioned closed set in the whole engine: `pack_type`. There are
 * genuinely exactly five mechanisms by which Society plugs into Physics (a
 * computed/answered lens, a question set, a taxonomy, a render layout, a config
 * of tunables). That five-ness is Physics, not preference (§9, T3 key detail).
 * The loader MAY branch on `pack_type`. It MUST NEVER branch on `pack_id` —
 * which lens, which taxonomy — that is Society. The nogod test grep-enforces it.
 */
export const PACK_TYPES = [
  "lens",
  "prompt",
  "taxonomy",
  "render",
  "config",
] as const;

export type PackType = (typeof PACK_TYPES)[number];

export function isPackType(value: unknown): value is PackType {
  return (
    typeof value === "string" && (PACK_TYPES as readonly string[]).includes(value)
  );
}

/**
 * The self-describing header + body. `declares` is opaque to the loader — its
 * meaning belongs to whichever operation later consumes the pack (Derive,
 * Elicit, Compare, Render). The loader validates only the header shape.
 */
export interface Pack {
  pack_type: PackType;
  pack_id: string;
  version: string;
  /** What the pack needs / emits / asks. Shape is pack-type-specific; loader treats it as opaque. */
  declares?: Record<string, unknown>;
  /** The actual data: computation reference, question list, area list, layout, copy. Opaque to the loader. */
  body: unknown;
}
