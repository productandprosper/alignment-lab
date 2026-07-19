import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import type { Note, NoteInput, NotesQuery } from "./types";

/**
 * The Note store (Physics, architecture §7).
 *
 * Three operations, no more: writeNote, readNotes, retractNote. There is no
 * update-content and no hard delete — the table is append-only and retraction
 * is a tombstone, so provenance and history are never lost (F2), snapshots are
 * a timestamp (T11), and consent withdrawal (T8) is a retraction the Gate can
 * honor without destroying auditability.
 *
 * Every function takes `Db` as its first argument (dependency injection) so the
 * exact same code runs against Railway Postgres in production and against
 * in-memory Postgres (pg-mem) in tests — no live cloud needed for `pnpm test`.
 *
 * Nothing here branches on subject_kind or facet_key. They are passed straight
 * through to storage as opaque strings.
 */

const COLUMNS =
  "id, subject_id, subject_kind, facet_key, value_json, lens_id, lens_version, signal_id, observed_at, confidence, retracted_at";

/** Normalize a raw DB row into a Note (timestamps → ISO strings, null-fill). */
function mapRow(row: Record<string, unknown>): Note {
  const iso = (v: unknown): string | null =>
    v instanceof Date ? v.toISOString() : ((v as string | null) ?? null);
  return {
    id: row.id as string,
    subject_id: row.subject_id as string,
    subject_kind: row.subject_kind as string,
    facet_key: row.facet_key as string,
    value_json: row.value_json ?? null,
    lens_id: (row.lens_id as string | null) ?? null,
    lens_version: (row.lens_version as string | null) ?? null,
    signal_id: (row.signal_id as string | null) ?? null,
    observed_at: iso(row.observed_at) as string,
    confidence:
      row.confidence === null || row.confidence === undefined
        ? null
        : Number(row.confidence),
    retracted_at: iso(row.retracted_at),
  };
}

/** Append one Note. Returns the stored Note (with its generated id). */
export async function writeNote(db: Db, input: NoteInput): Promise<Note> {
  const id = randomUUID();
  const observedAt = input.observed_at ?? new Date().toISOString();
  const { rows } = await db.query<Record<string, unknown>>(
    `INSERT INTO notes
       (id, subject_id, subject_kind, facet_key, value_json,
        lens_id, lens_version, signal_id, observed_at, confidence, retracted_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NULL)
     RETURNING ${COLUMNS}`,
    [
      id,
      input.subject_id,
      input.subject_kind,
      input.facet_key,
      JSON.stringify(input.value_json ?? null),
      input.lens_id ?? null,
      input.lens_version ?? null,
      input.signal_id ?? null,
      observedAt,
      input.confidence ?? null,
    ],
  );
  console.log(
    `[notes] write ${input.facet_key} subj=${input.subject_id} lens=${input.lens_id ?? "-"}`,
  );
  return mapRow(rows[0]);
}

/**
 * Read Notes matching a query. Excludes retracted Notes unless
 * `includeRetracted` is set. Ordered oldest-first for deterministic reads.
 */
export async function readNotes(
  db: Db,
  query: NotesQuery = {},
): Promise<Note[]> {
  const conds: string[] = [];
  const params: unknown[] = [];
  const bind = (col: string, val: unknown): void => {
    params.push(val);
    conds.push(`${col} = $${params.length}`);
  };

  if (query.subject_id !== undefined) bind("subject_id", query.subject_id);
  if (query.subject_kind !== undefined)
    bind("subject_kind", query.subject_kind);
  if (query.facet_key !== undefined) bind("facet_key", query.facet_key);
  if (query.lens_id !== undefined) bind("lens_id", query.lens_id);
  if (!query.includeRetracted) conds.push("retracted_at IS NULL");

  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const { rows } = await db.query<Record<string, unknown>>(
    `SELECT ${COLUMNS} FROM notes ${where} ORDER BY observed_at ASC, id ASC`,
    params,
  );
  return rows.map(mapRow);
}

/**
 * Retract a Note by id: set its tombstone. Content is never mutated and the
 * row is never removed. Returns the retracted Note, or null if it did not
 * exist or was already retracted (retraction is idempotent by omission).
 */
export async function retractNote(
  db: Db,
  id: string,
  retractedAt?: string,
): Promise<Note | null> {
  const ts = retractedAt ?? new Date().toISOString();
  const { rows } = await db.query<Record<string, unknown>>(
    `UPDATE notes SET retracted_at = $2
     WHERE id = $1 AND retracted_at IS NULL
     RETURNING ${COLUMNS}`,
    [id, ts],
  );
  console.log(`[notes] retract ${id}`);
  return rows[0] ? mapRow(rows[0]) : null;
}
