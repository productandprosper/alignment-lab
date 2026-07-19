import { Pool } from "pg";

/**
 * The database access seam (Physics).
 *
 * This is a standard Postgres client on `DATABASE_URL` (Railway managed
 * Postgres). The rest of the engine depends only on the tiny `Db` interface
 * below — never on `pg` directly — so tests can inject an in-memory Postgres
 * (pg-mem) and the store code stays identical in prod and in test.
 *
 * There is ZERO domain knowledge in this file. No system, life-area, question,
 * or tunable. Just "run SQL, get rows".
 */
export interface Db {
  query<R = Record<string, unknown>>(
    text: string,
    params?: readonly unknown[],
  ): Promise<{ rows: R[] }>;
}

let pool: Pool | null = null;

/**
 * The process-wide connection pool, created lazily on first use so that
 * importing this module never requires `DATABASE_URL` to be set (the pack
 * loader, the type layer, and unit tests must all import cleanly with no DB).
 */
export function getDb(): Db {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and paste your " +
        "Railway Postgres connection string (Railway → Postgres service → Variables → DATABASE_URL).",
    );
  }

  pool = new Pool({ connectionString });
  console.log("[scaffold] db connected");
  return pool;
}

/** Close the pool (used by scripts and graceful shutdown; never in request paths). */
export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
