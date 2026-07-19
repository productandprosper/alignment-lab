# The Alignment Engine

A mirror, not a verdict. This app profiles a person through multiple systems,
translates the results into one plain voice, shows where independent systems
converge, and measures how aligned a life is to that blueprint over time.

**This repo is Wave 1** of v1: the deployable skeleton (T1), the append-only
Note store (T2), the generic pack loader (T3), and the UI reference contract
(T4). The systems, questions, life-areas, and copy are **not** in the code —
they live in [`packs/`](./packs/) as swappable JSON. Delete every pack and the
app still boots. That is the whole architectural bet; see
[`2026-07-18-alignment-engine-v1-architecture copy.md`](./2026-07-18-alignment-engine-v1-architecture%20copy.md).

## Stack

| Concern    | Choice                                             |
| ---------- | -------------------------------------------------- |
| Framework  | Next.js (App Router) + TypeScript                  |
| Database   | Railway managed **Postgres**, via `DATABASE_URL`   |
| Auth       | **Clerk**                                          |
| Hosting    | **Railway**                                        |
| Package mgr| **pnpm**                                           |
| Tests      | Vitest (+ in-memory Postgres, no cloud needed)     |

---

## 1. Run it locally

### 1.1 Prerequisites

- **Node.js 20 or newer.** Check with `node -v`.
- **pnpm.** If `pnpm -v` prints "command not found", enable it once:
  ```bash
  corepack enable
  ```
  If that fails with a permissions error, install pnpm into your home folder:
  ```bash
  corepack enable --install-directory ~/.local/bin pnpm
  export PATH="$HOME/.local/bin:$PATH"   # add this line to your ~/.zshrc too
  ```

### 1.2 Install dependencies

From the repo root (`alignment-lab/`):

```bash
pnpm install
```

### 1.3 Create your local secrets file

```bash
cp .env.example .env.local
```

`.env.local` is git-ignored and is where your **real** keys go. `.env.example`
holds only placeholders — never put a real secret in it. The next two sections
tell you exactly which value goes on which line.

### 1.4 Run the tests (no cloud accounts needed yet)

```bash
pnpm test
```

The local suite runs against an in-memory Postgres, so it is green **before** you
create any Railway or Clerk account. You should see `23 passed`.

Per-task runs (as the plan specifies):

```bash
pnpm test scaffold        # T1
pnpm test notes/store     # T2 unit
pnpm test notes/nogod     # T2 physics/society conformance
pnpm test packs/loader    # T3 unit
pnpm test packs/nogod     # T3 physics/society conformance
pnpm test packs/unknown   # T3 adversarial (unknown pack loads)
```

### 1.5 Start the dev server

You need the Clerk keys (section 3) and `DATABASE_URL` (section 2) filled into
`.env.local` first. Then:

```bash
pnpm dev
```

Open http://localhost:3000 . Signed out, you are sent to Clerk's sign-in.
Signed in, you see the empty shell (a title bar with your account button and the
line "You're in.").

---

## 2. Create the Railway project + Postgres (where `DATABASE_URL` comes from)

You need a Railway account first: go to **https://railway.com**, click **Login**
(top right), and sign up (GitHub login is simplest).

### 2.1 Create the project and add Postgres

1. In the Railway dashboard, click **New Project** (or go to
   **https://railway.com/new**).
2. Choose **Deploy PostgreSQL** (Railway calls it "Provision PostgreSQL"). This
   creates a project with one Postgres service in it.
3. Wait ~30 seconds for the Postgres service to finish provisioning (its status
   dot turns green).

### 2.2 Copy your `DATABASE_URL`

1. In your project, click the **Postgres** service tile.
2. Click the **Variables** tab.
3. Find the variable named **`DATABASE_URL`**. Click the copy icon next to its
   value. It looks like:
   `postgresql://postgres:LONGPASSWORD@shinkansen.proxy.rlwy.net:12345/railway`
4. Open `alignment-lab/.env.local` and paste it as the value of `DATABASE_URL`:
   ```
   DATABASE_URL=postgresql://postgres:LONGPASSWORD@shinkansen.proxy.rlwy.net:12345/railway
   ```

> Which one to copy: use **`DATABASE_URL`** (the public proxy URL) for running
> migrations and dev **from your laptop**. When the app is deployed **on
> Railway**, prefer the private URL variable `DATABASE_URL` that Railway injects
> automatically inside the same project (section 5 handles this — you don't paste
> it by hand there).

### 2.3 Create the database schema (run migrations)

With `DATABASE_URL` set in `.env.local`, from the repo root:

```bash
pnpm migrate
```

(The runner auto-loads `.env.local`. To target a different database, override it
inline: `DATABASE_URL="postgresql://…" pnpm migrate`.)

Expected output ends with:

```
[migrate] applied 0000_init.sql
[migrate] applied 0001_notes.sql
[migrate] done — 2 new migration(s) applied
```

Re-running is safe; it prints `skip … (already applied)`.

---

## 3. Create the Clerk app (where the auth keys come from)

1. Go to **https://dashboard.clerk.com** and sign up / log in.
2. Click **Create application**.
3. Name it (e.g. `Alignment Engine`), choose the sign-in options you want
   (Email is fine to start), and click **Create application**.
4. You land on the **API keys** page. If not, click **API keys** in the left nav.
5. You will see two keys. Copy each into `alignment-lab/.env.local`:
   - **Publishable key** (starts `pk_test_…`) →
     ```
     NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_your_value
     ```
   - **Secret key** (starts `sk_test_…`, click "Show" first) →
     ```
     CLERK_SECRET_KEY=sk_test_your_value
     ```
6. Leave the four `NEXT_PUBLIC_CLERK_SIGN_IN_URL` / `_SIGN_UP_URL` /
   `_FALLBACK_REDIRECT_URL` lines exactly as they ship in `.env.example` — they
   already match the `/sign-in` and `/sign-up` routes in this app.

The **secret key is server-only** — never commit it, never expose it to the
browser. Only the `NEXT_PUBLIC_`-prefixed publishable key reaches the browser,
which is expected and safe.

---

## 4. Environment variables (the complete list)

| Variable                                   | Where it comes from                          | Secret? |
| ------------------------------------------ | -------------------------------------------- | ------- |
| `DATABASE_URL`                             | Railway → Postgres service → Variables       | **yes** |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`        | Clerk → API keys → Publishable key           | no      |
| `CLERK_SECRET_KEY`                         | Clerk → API keys → Secret key                | **yes** |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`            | fixed: `/sign-in`                            | no      |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL`            | fixed: `/sign-up`                            | no      |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | fixed: `/`                            | no      |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | fixed: `/`                            | no      |

---

## 5. Deploy to Railway

You will add a **second service** (the Next.js app) to the **same project** that
holds your Postgres, so they can talk over Railway's private network.

1. Push this repo to GitHub (a private repo is fine).
2. In your Railway project (the one with Postgres), click **New** → **GitHub
   Repo**, and pick this repository. Railway detects Next.js and sets build
   (`pnpm install && pnpm build`) and start (`pnpm start`) automatically.
3. Click the new app service → **Variables** tab → **New Variable**, and add:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` = your `pk_test_…`
   - `CLERK_SECRET_KEY` = your `sk_test_…`
   - `NEXT_PUBLIC_CLERK_SIGN_IN_URL` = `/sign-in`
   - `NEXT_PUBLIC_CLERK_SIGN_UP_URL` = `/sign-up`
   - `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` = `/`
   - `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` = `/`
   - `DATABASE_URL` = reference the Postgres service: type `${{` and Railway
     offers **`Postgres.DATABASE_URL`** — select it so the app uses the private
     connection string automatically.
4. Click the app service → **Settings** → **Networking** → **Generate Domain**
   to get a public URL.
5. Run the migrations against the deployed database once (from your laptop, using
   the **public** `DATABASE_URL` from section 2.2):
   ```bash
   DATABASE_URL="the-public-proxy-url" pnpm migrate
   ```
6. In the **Clerk dashboard**, add your new Railway domain under
   **Configure → Domains** (or the production instance settings) so Clerk accepts
   sign-ins from it.

Open the generated domain — you should get the Clerk sign-in, then the empty
shell after signing in.

---

## 6. Project layout

```
app/                     Next.js App Router (layout, empty shell, sign-in/up)
lib/
  db.ts                  Postgres access seam (the Db interface)
  auth.ts                Clerk actor helpers
  notes/                 T2 — the Note store (types + write/read/retract)
  packs/                 T3 — pack schema, generic loader, validator
migrations/              plain SQL, applied by scripts/migrate.ts
scripts/migrate.ts       migration runner (idempotent)
packs/                   T3 — swappable JSON packs (empty in Wave 1; see packs/README.md)
docs/ui/                 T4 — the reference-grounded screen-anatomy contract
tests/                   Vitest suite (runs against in-memory Postgres)
```

## 7. What Wave 2 adds (not in this repo yet)

The operation engine (Ingest/Derive/Elicit — T5), the numerology lens pack
(T6), the Greece workshop lens + question packs (T7), and the consent Gate (T8).
None of them change the engine's shape — they are new ops and new packs on top of
this Wave 1 foundation.
