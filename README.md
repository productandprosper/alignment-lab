# The Alignment Engine

A mirror, not a verdict. Enter your name and birth date, and it generates a
personal **blueprint** you can read on screen and **download as Markdown**.

**No login. No database required.** The blueprint is computed entirely in the
browser from our own numerology math (legally clean — none of any system's
trademarked terms), so nothing you type leaves the page.

## Stack

| Concern     | Choice                                        |
| ----------- | --------------------------------------------- |
| Framework   | Next.js (App Router) + TypeScript             |
| Hosting     | Railway                                        |
| Package mgr | pnpm 11 (pinned via `packageManager`)          |
| Runtime     | Node 22+ (`.nvmrc`)                            |
| Tests       | Vitest                                         |

## Run it locally

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm test       # 37 tests, no cloud needed
```

Open `http://localhost:3000`, type a name + birth date, click **Generate my
blueprint**, then **Download .md**.

## Deploy to Railway

The app needs **no environment variables**. Push to the branch Railway watches
(`main`) and it builds and deploys as-is:

1. Railway project → **New** → **GitHub Repo** → pick this repo. Nixpacks detects
   Next.js (`pnpm build` / `pnpm start`).
2. Service → **Settings → Networking → Generate Domain** → port **3000**.
3. Open the domain.

That's it — no keys, no Postgres needed for the generator.

## How the blueprint is computed

- `lib/compute/numerology.ts` — pure arithmetic: Life Path (birth date),
  Expression (all name letters), Heart's Desire (name vowels). Master numbers
  11/22/33 preserved.
- `lib/blueprint/meanings.ts` — our own plain-language interpretation copy.
- `lib/blueprint/generate.ts` — numbers + copy → the on-screen blueprint and the
  downloadable Markdown.
- `app/page.tsx` — the form, the result, and the download button.

## The engine foundation (optional, not needed to run)

Under the generator sits the reusable Note-graph foundation from the original
architecture — kept because it's how blueprints get *saved and compared* later:

```
lib/notes/     append-only Note store (types + write/read/retract)
lib/packs/     self-describing pack loader (systems/questions/copy as data)
migrations/    plain SQL, applied by scripts/migrate.ts
packs/         swappable JSON packs (empty by default; delete-the-default holds)
```

To use it you'd add Railway Postgres and set `DATABASE_URL`, then `pnpm migrate`.
The download-your-blueprint app above does not require any of this.

## Layout

```
app/                 the generator UI (page, layout, styles)
lib/compute/         numerology math
lib/blueprint/       meanings + Markdown generation
lib/notes, lib/packs foundation for saving/aggregating (optional)
tests/               Vitest suite (37 tests)
```
