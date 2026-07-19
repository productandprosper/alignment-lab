import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { newDb } from "pg-mem";
import type { Db } from "@/lib/db";

/**
 * An in-memory Postgres (pg-mem) with the real Note-store migration applied.
 *
 * This is what lets `pnpm test` exercise the actual store SQL with ZERO live
 * cloud services — no Railway, no DATABASE_URL. It also validates that
 * `migrations/0001_notes.sql` is real, runnable SQL, because tests load and
 * execute that exact file rather than a hand-copied schema.
 */
const here = dirname(fileURLToPath(import.meta.url));
const notesSql = readFileSync(
  join(here, "..", "..", "migrations", "0001_notes.sql"),
  "utf8",
);

export function createMemDb(): Db {
  const mem = newDb();
  mem.public.none(notesSql);
  const { Pool } = mem.adapters.createPg();
  const pool = new Pool();
  return pool as unknown as Db;
}
