-- 0000_init — base extensions for Railway Postgres.
--
-- pgcrypto gives us gen_random_uuid() should any future SQL want DB-side ids.
-- (The app currently generates ids in code, so this is future-proofing only.)
-- No domain tables here. The Note store is 0001.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
