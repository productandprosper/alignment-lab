/**
 * Migration runner for Railway Postgres.
 *
 * Applies every `migrations/NNNN_*.sql` file in filename order, exactly once,
 * inside a transaction, and records applied files in `schema_migrations`.
 * Idempotent: re-running applies only new files.
 *
 * Usage:
 *   DATABASE_URL=postgresql://… pnpm migrate
 */
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Client } from "pg";

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, "..", "migrations");

// Convenience: load .env.local if present so `pnpm migrate` works with no extra
// flags locally. In deployment, DATABASE_URL is already in the environment.
try {
  process.loadEnvFile(join(here, "..", ".env.local"));
} catch {
  // no .env.local — rely on the ambient environment (e.g. Railway)
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error(
      "[migrate] DATABASE_URL is not set. Set it to your Railway Postgres connection string.",
    );
    process.exit(1);
  }

  const client = new Client({ connectionString });
  await client.connect();
  console.log("[migrate] connected");

  try {
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         filename text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );

    const files = (await readdir(migrationsDir))
      .filter((f) => f.endsWith(".sql"))
      .sort();

    const applied = new Set(
      (
        await client.query<{ filename: string }>(
          "SELECT filename FROM schema_migrations",
        )
      ).rows.map((r) => r.filename),
    );

    let ran = 0;
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[migrate] skip ${file} (already applied)`);
        continue;
      }
      const sql = await readFile(join(migrationsDir, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1)",
          [file],
        );
        await client.query("COMMIT");
        ran += 1;
        console.log(`[migrate] applied ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    console.log(`[migrate] done — ${ran} new migration(s) applied`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("[migrate] failed:", err);
  process.exit(1);
});
