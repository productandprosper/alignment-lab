-- 0001_notes — the Note store (Physics, architecture §7).
--
-- ONE append-only table of self-describing rows. Not one table per system.
-- Not typed columns per facet. The engine stores and returns these rows but
-- never branches on subject_kind or facet_key.
--
-- Physics vs Society: subject_kind and facet_key are plain `text`. They are
-- NOT a Postgres ENUM and NOT a CHECK constraint against a fixed list — a
-- Postgres enum here would be exactly the Society-in-Physics leak the whole
-- architecture forbids. A person, a team, a brand, a role, or a subject_kind
-- invented next year all flow through unchanged.

CREATE TABLE IF NOT EXISTS notes (
  id            uuid PRIMARY KEY,
  subject_id    text        NOT NULL,           -- who/what this Note is about
  subject_kind  text        NOT NULL,           -- DATA value ("person","team","role","brand",…); never an enum
  facet_key     text        NOT NULL,           -- raw string key emitted by a pack; engine never interprets it
  value_json    jsonb,                          -- the observation; plain, no system jargon in the stored value
  lens_id       text,                           -- provenance: which pack produced it (null = human/ingest)
  lens_version  text,                           -- provenance: which pack version
  signal_id     text,                           -- provenance: which upstream Note/signal
  observed_at   timestamptz NOT NULL DEFAULT now(),
  confidence    double precision,               -- how strong the signal is (0..1), or null
  retracted_at  timestamptz                     -- append-only: retraction is a new state, never a delete
);

-- Typed flat index (P4): the hot query is "notes for this subject, this facet,
-- in time order".
CREATE INDEX IF NOT EXISTS notes_subject_facet_time_idx
  ON notes (subject_id, facet_key, observed_at);
