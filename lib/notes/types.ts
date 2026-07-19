/**
 * The Note — the one stored shape (architecture §4/§7).
 *
 * PHYSICS vs SOCIETY (non-negotiable):
 *   `subject_kind` and `facet_key` are `string`. They are NOT TypeScript
 *   unions. A union here ("person" | "team" | …) is the Society-in-Physics
 *   violation that kills the primitive — it would mean the engine has compiled
 *   knowledge of which subjects and which facets exist. It must not. These are
 *   opaque strings the engine stores and returns but never branches on.
 *
 * The conformance test (tests/notes/nogod.test.ts) grep-enforces this.
 */
export interface Note {
  id: string;
  subject_id: string;
  /** DATA value ("person","team","role","brand",…). Opaque string, never a union. */
  subject_kind: string;
  /** Raw key emitted by a pack. Opaque string, engine never interprets it. */
  facet_key: string;
  /** The observation itself. Plain value; no system jargon in stored content. */
  value_json: unknown;
  /** Provenance: which pack produced this Note (null = human answer / raw ingest). */
  lens_id: string | null;
  /** Provenance: which version of that pack. */
  lens_version: string | null;
  /** Provenance: which upstream Note/signal this was derived from. */
  signal_id: string | null;
  /** When the observation was made (ISO 8601). */
  observed_at: string;
  /** How strong the signal is (0..1), or null. */
  confidence: number | null;
  /** Append-only tombstone: retraction is a new state, never a delete. */
  retracted_at: string | null;
}

/** Fields a caller supplies when writing a Note; the store fills id/timestamps. */
export interface NoteInput {
  subject_id: string;
  subject_kind: string;
  facet_key: string;
  value_json: unknown;
  lens_id?: string | null;
  lens_version?: string | null;
  signal_id?: string | null;
  /** Defaults to now() if omitted. */
  observed_at?: string;
  confidence?: number | null;
}

/**
 * A read filter. Every field is optional; omitting all reads every live Note.
 * `includeRetracted` is the only way to see tombstoned Notes (audit reads).
 */
export interface NotesQuery {
  subject_id?: string;
  subject_kind?: string;
  facet_key?: string;
  lens_id?: string;
  /** When true, retracted Notes are included (audit). Default false. */
  includeRetracted?: boolean;
}
