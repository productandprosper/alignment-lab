# The Alignment Engine v1 Architecture

**Date:** 2026-07-18
**Status:** DRAFT — Round 1 (author-complete, pre-audit)
**Template Version:** 2.0 (adapted: EEAF recipe chain, Envelope/Slot dispatch, Rust/WASM, and the 1-trillion-ops/0-RAM mandate are out of scope as Jibran infrastructure, not universal law)
**Research Source:** Primitives capture (2026-07-18), one-page brief (2026-07-18), scope-and-constraints (2026-07-18), trait-shape recommendation (2026-07-18), research findings (2026-07-18)
**Repos Affected:** `alignment-engine` (NEW — greenfield, no existing code)
**Depends On:** Nothing. Greenfield.
**Related Plans:** [Primitives Capture](./2026-07-18-primitives-capture.md) — the L069 primitive this plan builds.

**Investigation Sources:**
- `capture:` `./2026-07-18-primitives-capture.md`
- `brief:` `./2026-07-18-one-page-brief.md`
- `scope:` `./2026-07-18-scope-and-constraints.md`
- `research:` `./2026-07-18-research-findings.md`
- `questions:` `./2026-07-18-question-bank.md`

---

## Structural Contract

> This plan conforms to Jibran's `plan-file-template.md` v2.0, universal rules only. Every mandatory section is present. Physics-vs-Society is enforced: no system name, no life-area list, no question, and no numeric tunable lives in engine code. Every such value is a pack (data) or a config field. The acceptance test for the whole plan is the **delete-the-default test**: remove every pack and the engine still runs.
>
> **Dropped from the template as non-universal infrastructure:** EEAF recipe chain, Envelope/Slot dispatch, the `bitfield-packages` L093 inventory, Rust/WASM crate structure, and the 1-trillion-reads / 0-application-RAM performance mandate. The god-package *principle* is retained (every module owns one job); its EEAF *mechanism* is not.

---

## Table of Contents

1. Executive Summary
2. The Problem (L055 Deepest Root)
3. The Category (L063)
4. The Generative Primitive (L069)
5. Constraint Stack (L079/L080)
6. What Exists Today (Audit)
7. Architecture: The Note Store (Physics)
8. Architecture: The Ten Operations (Physics)
9. Architecture: Packs — the Society Boundary
10. Architecture: Legally-Clean Computation
11. Reference-Grounded Screen Contract (UI)
12. Task Breakdown (Waves)
13. Tasks T1–T14
14. Dependency Graph
15. 1000x Compliance Trace (L072)
16. Performance Contract (P1–P7)
17. L077 Analysis: Skip Intermediate
18. L078 Analysis: Industry Standard Is The Floor
19. Risk Registry (FMEA)
20. Acceptance Criteria
21. What Is NOT In Scope (Already Correct)
22. Becomes Possible After This Plan (Emergent)
23. Audit Trail
24. Ceiling You Haven't Hit Yet (L081)

---

## 1. Executive Summary

Nothing exists yet. This plan builds v1 of the Alignment Engine: a working mirror that profiles one person through multiple systems, translates the results into one plain voice, shows where independent systems converge, measures how aligned their life is to that blueprint across the areas of their life, and tracks it over time. Consent-gated, legally clean, privacy-first.

The architecture adds one thing: **the Note-graph engine.** One stored shape (the Note) and ten closed operations, with every system, question, life-area taxonomy, interpretation voice, and render layout living outside the engine as swappable packs (data). This is the whole bet. It is what lets a fifth system be added tomorrow with zero engine change, and it is what makes the cross-person meta-code research computable later without rebuild.

v1 ships with two lens packs (numerology, computed by our own code; and the Greece "Finding Your Purpose" workshop lens driven by questions), one life-area taxonomy pack, one render pack (the one-page blueprint), and the consent gate. Astrology and Human Design are deliberately deferred to a second pack wave, not because the engine needs changing for them, but because their legally-clean computation is more work. Deferring them costs zero architecture. That is the proof the primitive is right.

Stack (Supersession Clause applies, §7): Next.js App Router + Supabase Postgres + Clerk auth, deployed on Vercel. Packs are versioned JSON in the repo. All chart math is our own code, using none of the systems' trademarked terms or copyrighted interpretation text.

## 2. The Problem (L055 Deepest Root)

- **Symptom:** four esoteric systems named, more coming; each speaks its own vocabulary; none can be compared to another; a life has no measured relationship to any of them.
- **One level down:** building one module per system means a code change per system forever, and no two systems' outputs are comparable, so "where do they converge" (the actual product promise) is impossible.
- **Two levels down:** the system was never the unit of work. The unit is *an observation about a person, tagged with where it came from.*
- **Physics bedrock:** if every system's output is the same shape (a provenanced Note), systems blend, agreement and disagreement are computable and showable, alignment is a comparison between two Note-sets, and change is a diff between two snapshots. The deepest root of the original request is that it named instances of a Note-and-operations machine.

## 3. The Category (L063)

**Category:** turn observations about a subject into an honest mirror, measure the gap between who the subject is and how they live, over time and across a population.

This single category eliminates, as instances: Human Design, Gene Keys, astrology, numerology, the Greece workshop, personality tests, hiring rubrics, brand archetypes, relationship compatibility, founder-idea fit, and the meta-code research. None is a new category. Each is a setting of Subject + which lenses + which comparison + which render. That is 11+ named instances collapsed to one machine.

## 4. The Generative Primitive (L069)

### The primitive: the Note

```
Note = { subject, facet, value, source(lens+signal), time, confidence }
```

Every object is a Note of a type. Every capability is one of ten operations, all Note-in / Note-out (closed set): **Ingest, Derive, Elicit, Converge, Compare, Recommend, Snapshot, Aggregate, Render, Gate.** Full definitions in the capture (§4) and formalized here in §8.

### The L069 closure test

`compose(any_op, any_op)` is valid by construction: every operation's output is a Note, and every operation's input is Notes, so any output feeds any input with no special case and no branch on a system name. Verified adversarially in the capture's gauntlet (self-reference, infinite nesting, fork/merge, delete/resurrect, adversarial lens, brand-as-subject) and re-encoded as the adversarial test suite in T5/T9/T10.

### Emergent capabilities (designed 2 lenses + self-vs-life; get for free)

Person-to-person fit, team composition, founder-idea fit, hiring reflection, longitudinal tracking, cohort research (the meta-code), Personal Brand Builder, Product Lab crossover. All are configurations, zero new engine code. Documented in §22.

## 5. Constraint Stack (L079/L080)

### Filter constraints (the noes)
- F1: Engine code names no system, no life area, no question, no numeric threshold.
- F2: Every Note traces to its source; nothing is shown that cannot be decomposed into its source Notes.
- F3: Convergence shows its parts, including disagreement; conflict is surfaced and the person is asked, never papered over.
- F4: No cross-person read runs before consent is checked.
- F5: No predictive or deterministic claim. The claim is a wellbeing claim, measured by self-reported alignment.
- F6: Legally clean: our own computation, none of the systems' trademarked terms or copyrighted text.

### Generator constraints (the yeses)
- G1: One Note shape for every system.
- G2: Every operation is Note-in / Note-out (closed set).
- G3: Lenses, taxonomies, questions, interpretation copy, and render layouts are packs (data), each versioned.

### Surviving region
Exactly one architecture satisfies all of F1–F6 and G1–G3 simultaneously: **a Note-graph store + ten closed operations + pluggable packs + a consent gate + our own computation layer.** Everything esoteric or branded is a pack. The engine is small and boring on purpose.

## 6. What Exists Today (Audit)

| Item | State |
|---|---|
| Codebase | None. Greenfield. |
| Primitive | Captured and adversarially checked (2026-07-18 capture). |
| Product brief | Complete (one-page brief). |
| Legal/technical/competitive/evidence research | Complete (research findings). |
| Question bank | Drafted (question bank) — becomes the workshop Elicit pack in T7. |
| Trait shape | Recommended (trait-shape doc) — informs the Note.facet vocabulary in packs, not engine. |
| Packs, engine, UI | Do not exist. This plan builds them. |

---

## 7. Architecture: The Note Store (Physics)

> **Supersession Clause:** This decision is the current best architectural understanding. If a future approach demonstrates, via the Evaporating Cloud (trace the assumption, test Physics vs Society, satisfy all current requirements and more) or via L055/L097, that it is architecturally superior, it SHOULD supersede this using the Inline Supersession Pattern. Better architecture always wins over documentation.

The store is a single append-only table of Notes. Not one table per system. Not typed columns per facet. One table, self-describing rows.

```
notes(
  id, subject_id, subject_kind,   -- subject_kind is a DATA value ("person","team","role","brand"), not an enum in code
  facet_key,                       -- raw string key emitted by a pack; engine never interprets it
  value_json,                      -- the observation; plain, no system jargon in stored value
  lens_id, lens_version, signal_id,-- provenance: which pack, which version, which upstream Note
  observed_at, confidence,
  retracted_at                     -- append-only; retraction is a new state, never a delete (F2, gauntlet delete/resurrect)
)
```

**Why append-only + retraction, not update/delete:** so provenance and history are never lost (F2), so snapshots are cheap (a snapshot is a timestamp, §8 Snapshot), and so consent withdrawal is a retraction the Gate honors without destroying auditability. This is the delete/resurrect gauntlet case handled structurally.

**Physics vs Society here:** `subject_kind` and `facet_key` are opaque strings the engine stores and returns but never branches on. There is no `if subject_kind == "person"` anywhere. A team, a company, a brand, a role, or a Subject-kind invented next year all flow through unchanged.

## 8. Architecture: The Ten Operations (Physics)

> **Supersession Clause:** as §7.

Each operation is a pure function over Notes. The engine exposes exactly these ten and no more. None branches on a system name (F1). Numeric behavior (batch sizes, confidence floors, convergence thresholds) is read from a config pack, never hardcoded (F1, auditor directive on numeric tunables).

| Op | Signature (conceptual) | Notes produced |
|---|---|---|
| Ingest | external input → Notes | raw signal Notes |
| Derive | (Notes, lens pack) → Notes | interpretation Notes tagged to the lens |
| Elicit | (prompt pack, prior Notes) → question; answer → Notes | signal Notes from a human |
| Converge | Notes about one subject → Notes | throughline Notes + disagreement Notes |
| Compare | (Note-set A, Note-set B, rubric pack) → Notes | score/gap Notes |
| Recommend | (gap Notes, suggestion pack) → Notes | suggestion Notes |
| Snapshot | (subject, timestamp) → Note-set; diff(t1,t2) → Notes | change Notes |
| Aggregate | (Notes across many subjects) → Notes | population pattern Notes |
| Render | (Notes, render pack) → View | a View (the only non-Note output) |
| Gate | (actor, subject, consent Notes) → allow/deny | wraps every read and Derive |

**Key property (L069):** because inputs and outputs are all Notes, `Render(Converge(Derive(Elicit(...))))` and every other composition is legal with zero glue code. The closure test is the acceptance test for this section.

## 9. Architecture: Packs — the Society Boundary

> **Supersession Clause:** as §7.

A pack is a versioned JSON document with a declared type. Five pack types in v1: `lens`, `prompt`, `taxonomy`, `render`, `config`. (A sixth, `consent`, is data authored per-user at runtime, not a shipped pack.) The engine loads a pack by reading its self-describing header; it has no compiled knowledge of any specific pack.

```
pack = {
  pack_type,        -- "lens" | "prompt" | "taxonomy" | "render" | "config"
  pack_id, version,
  declares,         -- what signals it needs (lens), what facets it emits, what questions it asks, etc.
  body              -- the actual data: computation reference, question list, area list, layout, copy
}
```

**The delete-the-default test (this section's acceptance test):** remove every pack from the repo. The engine boots, the Note store works, the ten operations run and simply produce nothing (no lenses to derive, no questions to ask). Drop in one brand-new lens pack the codebase has never seen, and Derive runs it. Zero engine change. If this test fails, F1 is violated somewhere and the plan is non-conforming.

**Interpretation copy is a pack, not code (F6 legal):** every human-facing sentence lives in a `render` or `lens` pack body that we authored, using none of the systems' trademarked terms.

## 10. Architecture: Legally-Clean Computation

> **Supersession Clause:** as §7.

Any lens that needs a computed chart (numerology in v1; astrology/HD later) computes it with our own code, not a third-party charting library that carries licensed interpretation text. v1 numerology is pure arithmetic over name and birth date, so it is fully our own. The lens pack body references our computation function by id; the function lives in the engine's computation layer as generic math, and the *labels and meanings* live in the pack. This split is what keeps computation reusable and interpretation legally clean and swappable.

---

## 11. Reference-Grounded Screen Contract (UI)

UI is in scope (the one-page blueprint and the intake/question flow), so this section is mandatory. UI implementation is illegal until T4 opens the named references below. "Make it clean" is a hard rejection.

- **Package job (plain words):** "Show me who I am in a way I actually recognize, and show me honestly where my life does and doesn't match it."
- **Screens in scope:** (a) intake + adaptive question flow (Elicit); (b) the one-page blueprint (Render); (c) the alignment view across life areas (Compare render); (d) consent screen (Gate).
- **Reference inventory (open these exact apps/screens in T4 via Mobbin MCP `search_screens`/`search_flows`, cite each `mobbin_url`):**
  - The Pattern — profile / "your nature" reading screens (translation of a system into plain language).
  - CHANI — daily reading + onboarding birth-data capture flow.
  - Co-Star — chart and "your day" density and typography.
  - Finch / How We Feel / Reflectly — check-in and reflection flows, gentle question sequencing.
  - Sanctuary — conversational onboarding.
  - Linear / Reclaim — for the honest, non-mystical "middle" posture on the alignment dashboard.
  - Search terms to reproduce the set: `the pattern profile`, `chani onboarding`, `co-star chart`, `finch check in`, `reflectly journal` (ios + web).
- **Screen anatomy:** derived in T4 from the opened screens, not invented here.
- **Translation boundary (L114/L118):** no internal vocabulary ("Note", "Derive", "facet_key", "lens pack", "provenance") ever appears in product UI. The person sees plain language only.
- **Generic / data-driven gate:** life areas render from the taxonomy pack rows, not hardcoded tiles; convergence tone (agree/disagree) is a data-driven decoder (raw key → {label, tone}), never `if status ===`.
- **Render-state matrix:** empty (no answers yet), sparse (one lens), dense (multiple lenses converged), loading, error, offline, mobile, desktop.
- **Visual proof path:** T14 drives the full flow in-browser and captures screenshots; compile + tests alone do not close a UI task.

---

## 12. Task Breakdown (Waves)

### Wave 1: Independent
| Task | Name | What | Depends On |
|---|---|---|---|
| T1 | Scaffold | Next.js + Supabase + Clerk + Vercel skeleton | None |
| T2 | Note store | append-only Notes schema + read/write/retract | None |
| T3 | Pack loader | self-describing pack format + generic loader + conformance | None |
| T4 | UI reference contract | open named references, produce screen-anatomy doc | None |

### Wave 2: Depends on Wave 1
| Task | Name | What | Depends On |
|---|---|---|---|
| T5 | Operation engine | Ingest, Derive, Elicit as closed Note-in/Note-out ops | T2, T3 |
| T6 | Numerology lens pack | our own computation + interpretation pack | T3 |
| T7 | Workshop lens + prompt pack | Greece blueprint as lens + question bank as Elicit pack | T3 |
| T8 | Consent gate | Gate wrapping every read/derive | T2 |

### Wave 3: Depends on Waves 1+2
| Task | Name | What | Depends On |
|---|---|---|---|
| T9 | Converge | throughline + disagreement Notes | T5, T6, T7 |
| T10 | Compare (self vs life) | taxonomy pack + gap scoring | T5, T7 |
| T11 | Snapshot + diff | timestamped snapshots + change Notes | T2, T5 |

### Wave 4
| Task | Name | What | Depends On |
|---|---|---|---|
| T12 | Render: blueprint | one-page blueprint + alignment view | T4, T9, T10 |
| T13 | Recommend | suggestion pack + gap→suggestion op | T10 |

### Wave 5
| Task | Name | What | Depends On |
|---|---|---|---|
| T14 | E2E walkthrough + visual proof | one real person through the whole flow | all |

### Critical Paths
```
T2 ─┐
T3 ─┼─→ T5 ─┬─→ T9 ──┐
T1 ─┘       ├─→ T10 ─┼─→ T12 ─→ T14
T6 ─────────┘        │   T13 ─→ ┘
T7 ─────────→ T10    │
T2 ─→ T8             │
T2 ─→ T11 ───────────┘
T4 ────────────────→ T12
```

---

## 13. Tasks

### T1 — Scaffold

**What.** A deployable Next.js App Router app with Supabase Postgres, Clerk auth, and a Vercel deployment, rendering a signed-in empty shell.
**Why (L055).** Physics needs a home; every later task lands in this skeleton.
**Files:** `app/`, `lib/db.ts`, `lib/auth.ts`, `supabase/migrations/0000_init.sql`, `.env.example`, `README.md` — all CREATE.
**Key detail.** No domain logic here. Auth and DB connection only. Straightforward.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Integration | signed-in user reaches empty shell; DB reachable | `tests/scaffold.test.ts` | `pnpm test scaffold` |
**Observability.** `[scaffold] db connected`, `[auth] user {id} session start`.
**Adjacent work.** Self-contained.
**Acceptance.** 1. App deploys to a Vercel preview (URL loads). 2. Sign-in works (manual). 3. `pnpm test scaffold` green.
**Scope.** MEDIUM.

### T2 — Note store

**What.** The append-only Notes table (§7) plus a typed data-access layer: `writeNote`, `readNotes(query)`, `retractNote`. No update, no hard delete.
**Why (L055).** The Note is the primitive; everything reads and writes Notes.
**Files:** `supabase/migrations/0001_notes.sql` (CREATE — the §7 schema), `lib/notes/store.ts` (CREATE — `writeNote/readNotes/retractNote`), `lib/notes/types.ts` (CREATE — `Note` type, `subject_kind`/`facet_key` typed as `string`, never a union).
**Key detail.** `subject_kind` and `facet_key` MUST be `string`, not a TS union. A union here is the Society-in-Physics violation that kills the primitive. Retraction sets `retracted_at`; reads exclude retracted by default but can include them for audit.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | write then read returns the Note; retract hides it; audit read shows it | `tests/notes/store.test.ts` | `pnpm test notes/store` |
| Conformance | no `enum`/union on subject_kind/facet_key (grep) | `tests/notes/nogod.test.ts` | `pnpm test notes/nogod` |
**Observability.** `[notes] write {facet_key} subj={subject_id} lens={lens_id}`, `[notes] retract {id}`.
**Adjacent work.** Consent enforcement on reads → Task T8. Snapshots over this table → Task T11.
**Acceptance.** 1. CRUD-minus-delete works (unit green). 2. `grep -rE "subject_kind ?: ?['\"]|facet_key ?: ?['\"]" lib` finds no literal-union typing. 3. Retracted Notes never returned by default reads.
**Scope.** MEDIUM.

### T3 — Pack loader

**What.** The pack format (§9) and a generic loader that loads any pack by its self-describing header, plus a conformance validator.
**Why (L055).** Packs are the Society boundary; the loader is what keeps systems out of engine code.
**Files:** `packs/README.md` (CREATE — format spec), `lib/packs/schema.ts` (CREATE — pack header schema; `pack_type` is a small closed set because there genuinely are only five kinds of pack, which is Physics, not preference), `lib/packs/loader.ts` (CREATE — `loadPacks(dir)`, no per-pack knowledge), `lib/packs/validate.ts` (CREATE).
**Key detail.** The loader may branch on `pack_type` (Physics: there are exactly five mechanisms) but MUST NOT branch on `pack_id` (Society: which lens). This is the subtle line; the conformance test enforces it.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | loads a fixture pack; rejects a malformed one | `tests/packs/loader.test.ts` | `pnpm test packs/loader` |
| Conformance | loader source contains no pack_id literal | `tests/packs/nogod.test.ts` | `pnpm test packs/nogod` |
| Adversarial | an unknown-shaped lens pack loads and is callable | `tests/packs/unknown.test.ts` | `pnpm test packs/unknown` |
**Observability.** `[packs] loaded {pack_type}:{pack_id}@{version}`.
**Adjacent work.** Self-contained.
**Acceptance.** 1. Fixture pack loads (unit green). 2. `grep` finds no `pack_id ===`/`switch(pack_id)` in `lib/packs`. 3. Delete-the-default: with `packs/` empty, loader returns `[]` and the app still boots.
**Scope.** MEDIUM.

### T5 — Operation engine (Ingest, Derive, Elicit)

**What.** Three closed ops: `ingest(input)→Notes`, `derive(notes, lensPack)→Notes`, `elicit(promptPack, priorNotes)→question` and `recordAnswer(answer)→Notes`.
**Why (L055).** These are the first three of the ten operations; they turn inputs and systems into Notes.
**Files:** `lib/ops/ingest.ts`, `lib/ops/derive.ts`, `lib/ops/elicit.ts` (all CREATE), `lib/ops/index.ts` (CREATE — the closed op registry).
**Key detail.** `derive` invokes the lens pack's declared computation by id and tags every output Note with `lens_id`/`lens_version`/`signal_id`. It never inspects which lens it is. `elicit` selects the next question by reading prior Notes against the prompt pack's declared conditions (adaptive), still no system branch.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | each op maps Notes→Notes with correct provenance | `tests/ops/*.test.ts` | `pnpm test ops` |
| Adversarial (closure) | `derive(elicit(...))` and `derive(ingest(...))` compose with no glue | `tests/ops/closure.test.ts` | `pnpm test ops/closure` |
| Conformance | ops source contains no lens_id literal | `tests/ops/nogod.test.ts` | `pnpm test ops/nogod` |
**Observability.** `[ops] derive lens={lens_id} in={n} out={m}`, `[ops] elicit next={question_id}`.
**Adjacent work.** Converge/Compare/Snapshot → T9/T10/T11. Gate wrapping these → T8.
**Acceptance.** 1. Ops unit green. 2. Closure test green (compositions need zero special case). 3. `grep` finds no lens_id literal in `lib/ops`.
**Scope.** LARGE.

### T6 — Numerology lens pack

**What.** Our own numerology computation (life-path and expression from birth date and name) plus an interpretation lens pack authored in our voice.
**Why (L055).** Proves the engine runs a computed system with zero engine change; gives v1 a birth-data lens with no legal exposure.
**Files:** `lib/compute/numerology.ts` (CREATE — pure arithmetic, generic math), `packs/lens/numerology.v1.json` (CREATE — declares birth-date/name signals, emits facet keys, carries our interpretation copy).
**Key detail.** Math in the engine, meaning in the pack (§10). No trademarked terms. The computation function is registered generically and referenced by id from the pack.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | computation correctness | `tests/compute/numerology.test.ts` | `pnpm test compute/numerology` |
| Golden | fixed birthdate → exact expected numbers | `tests/compute/numerology.golden.test.ts` | `pnpm test compute/numerology.golden` |
| Conformance | pack passes validator; copy contains no banned trademarked strings | `tests/packs/numerology.conf.test.ts` | `pnpm test packs/numerology` |
**Observability.** `[compute] numerology lifepath={n}`.
**Adjacent work.** Astrology/HD lenses → §22 (deferred pack wave, zero engine change).
**Acceptance.** 1. Golden test green. 2. `derive` over this pack produces provenanced Notes (integration via T5). 3. Trademark-term grep is clean.
**Scope.** MEDIUM.

### T7 — Workshop lens + prompt pack

**What.** The Greece "Finding Your Purpose" blueprint encoded as (a) a taxonomy of facets (Vision, Unique Abilities, Destiny/Divine, Life Experiences, What Sparks Joy, plus the Vision sub-areas) and (b) the question bank as an Elicit prompt pack.
**Why (L055).** Your own IP becomes a lens with zero engine change; proves a non-computed, question-driven system uses the identical machine.
**Files:** `packs/lens/workshop.v1.json` (CREATE — facets it emits), `packs/prompt/workshop-questions.v1.json` (CREATE — from `2026-07-18-question-bank.md`).
**Key detail.** No engine code. This entire task is authoring two JSON packs against the T3 schema. If it needs any engine change, T3/T5 have a Physics-vs-Society leak; fix there.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Conformance | both packs validate; question conditions reference only declared facets | `tests/packs/workshop.conf.test.ts` | `pnpm test packs/workshop` |
**Observability.** `[packs] loaded prompt:workshop-questions@v1 ({k} questions)`.
**Adjacent work.** Self-contained.
**Acceptance.** 1. Packs validate. 2. `elicit` sequences workshop questions (integration via T5). 3. Zero engine files changed by this task (`git diff --name-only` touches only `packs/`).
**Scope.** SMALL.

### T8 — Consent gate

**What.** `Gate(actor, subject, action)` that reads the subject's consent Notes and allows or denies every read and every derive.
**Why (L055).** F4 (no cross-person read before consent) is a Physics invariant, not a feature bolted on later.
**Files:** `lib/ops/gate.ts` (CREATE), `lib/notes/store.ts` (MODIFY — `readNotes` and `derive` call sites route through `gate()`; wrap the exported functions, ~2 wrap points).
**Key detail.** Consent is itself a Note (`facet_key = "consent.grant"` with scope in `value_json`). Retracting consent is a retraction Note; the Gate honors it immediately. Fail-closed: no consent Note = deny.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | grant allows; retract denies; absent denies (fail-closed) | `tests/ops/gate.test.ts` | `pnpm test ops/gate` |
| Adversarial | cross-subject read without consent is denied | `tests/ops/gate.adv.test.ts` | `pnpm test ops/gate.adv` |
**Observability.** `[gate] {allow|deny} actor={id} subj={id} action={read|derive}`.
**Adjacent work.** Anonymized aggregate consent for research → §22 (Aggregate, future).
**Acceptance.** 1. Fail-closed proven (unit green). 2. Every `readNotes`/`derive` path is gated (grep: no ungated store import outside `gate.ts`). 3. Retraction denies on next read.
**Scope.** MEDIUM.

### T9 — Converge

**What.** `converge(notesForOneSubject)→Notes`: emits throughline Notes where independent lenses agree and disagreement Notes where they conflict.
**Why (L055).** "Where systems converge is the real signal" is the core product promise; it must show its parts (F3).
**Files:** `lib/ops/converge.ts` (CREATE), `packs/config/converge.v1.json` (CREATE — agreement threshold and grouping rules as DATA, not constants).
**Key detail.** Convergence groups Notes by a declared facet-mapping (from the taxonomy pack), never by hardcoded facet names. Every throughline Note links to the source Notes that produced it (F2), so the UI can always expand "why."
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | agreeing Notes → throughline; conflicting → disagreement | `tests/ops/converge.test.ts` | `pnpm test ops/converge` |
| Golden | fixture multi-lens set → exact throughline set | `tests/ops/converge.golden.test.ts` | `pnpm test ops/converge.golden` |
| Conformance | no numeric threshold literal in source (all from config pack) | `tests/ops/converge.nogod.test.ts` | `pnpm test ops/converge.nogod` |
**Observability.** `[ops] converge subj={id} throughlines={n} disagreements={m}`.
**Adjacent work.** Rendering convergence with expandable sources → T12.
**Acceptance.** 1. Golden green. 2. Every throughline Note carries source links (unit assert). 3. Threshold grep clean.
**Scope.** MEDIUM.

### T10 — Compare (self vs life)

**What.** `compare(selfNotes, lifeNotes, rubricPack)→gapNotes` plus the life-area taxonomy pack that defines the areas and the elicit questions that capture "how you are actually living."
**Why (L055).** Alignment is a comparison between who-you-are Notes and how-you-live Notes; this is the "measure the gap" half of the category.
**Files:** `lib/ops/compare.ts` (CREATE), `packs/taxonomy/life-areas.v1.json` (CREATE — Home, Health, Love, Prosperity, Adventure from the Vision list, as rows), `packs/prompt/life-audit.v1.json` (CREATE — how-you-live questions), `packs/config/compare-rubric.v1.json` (CREATE — scoring as data).
**Key detail.** `compare` is subject-pair-agnostic: self-vs-life today, person-vs-role (hiring) and person-vs-person (compatibility) later use the identical function with different Note-sets. No branch on "this is a self comparison."
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | aligned area → low gap; mismatched → high gap | `tests/ops/compare.test.ts` | `pnpm test ops/compare` |
| Adversarial | same function scores person-vs-role fixture with no code change | `tests/ops/compare.adv.test.ts` | `pnpm test ops/compare.adv` |
| Conformance | life areas read from taxonomy pack, not hardcoded | `tests/ops/compare.nogod.test.ts` | `pnpm test ops/compare.nogod` |
**Observability.** `[ops] compare areas={n} avg_gap={x}`.
**Adjacent work.** Hiring/compatibility renders → §22 (free, different Render only).
**Acceptance.** 1. Gap scoring green. 2. Person-vs-role adversarial green with zero new code. 3. No life-area literal in `lib/ops/compare.ts`.
**Scope.** MEDIUM.

### T11 — Snapshot + diff

**What.** `snapshot(subject, t)` (a timestamp marker) and `diff(subject, t1, t2)→changeNotes`.
**Why (L055).** "Tracks it over time" is a diff over the append-only store; no separate history system needed.
**Files:** `lib/ops/snapshot.ts` (CREATE).
**Key detail.** Because the store is append-only (§7), a snapshot is just a timestamp; diff reads Notes as-of each time and emits change Notes. No copying, no versions table.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | add a Note between t1,t2 → diff shows exactly that change | `tests/ops/snapshot.test.ts` | `pnpm test ops/snapshot` |
**Observability.** `[ops] diff subj={id} changes={n}`.
**Adjacent work.** Self-contained.
**Acceptance.** 1. Diff correctness green. 2. No new tables (migration diff empty). 3. Retracted-between-snapshots shows as a change.
**Scope.** SMALL.

### T12 — Render: blueprint + alignment view

**What.** The one-page blueprint (Converge output in plain language) and the life-area alignment view (Compare output), driven by a render pack, with expandable "why" (source Notes).
**Why (L055).** The mirror is the product surface; it must show plain language and let a person open any claim to its sources (F2, F3).
**Files:** `packs/render/blueprint.v1.json` (CREATE — layout + copy), `app/blueprint/page.tsx` (CREATE), `app/alignment/page.tsx` (CREATE), `components/NoteExpand.tsx` (CREATE — expand a claim to its source Notes).
**Key detail.** No internal vocabulary in UI (§11 translation boundary). Life areas and convergence tone render from pack/data rows, not hardcoded tiles or `if status===`. Blocked until T4's screen-anatomy doc exists.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Integration | fixture subject renders blueprint + alignment | `tests/ui/blueprint.test.ts` | `pnpm test ui/blueprint` |
| Conformance | no internal terms (Note/Derive/facet) in rendered DOM | `tests/ui/vocab.test.ts` | `pnpm test ui/vocab` |
**Observability.** `[render] blueprint subj={id} sections={n}`.
**Adjacent work.** Hiring/relationship renders → §22.
**Acceptance.** 1. Renders for a fixture (integration green). 2. Vocab test clean. 3. Every claim expands to sources (manual + test). 4. Matches T4 anatomy (visual proof in T14).
**Scope.** LARGE.

### T13 — Recommend

**What.** `recommend(gapNotes, suggestionPack)→suggestionNotes`: small moves to close the largest gaps.
**Why (L055).** "Suggests small moves" — maps gap Notes to action Notes, the last operation in the v1 loop.
**Files:** `lib/ops/recommend.ts` (CREATE), `packs/suggestion/moves.v1.json` (CREATE — gap-pattern → suggestion copy, as data).
**Key detail.** Suggestions are data keyed by gap pattern, not `if area == "Health"`. Engine matches gap Notes to pack rows generically.
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Unit | a gap Note yields the mapped suggestion | `tests/ops/recommend.test.ts` | `pnpm test ops/recommend` |
| Conformance | no life-area literal in source | `tests/ops/recommend.nogod.test.ts` | `pnpm test ops/recommend.nogod` |
**Observability.** `[ops] recommend gaps={n} suggestions={m}`.
**Adjacent work.** Self-contained.
**Acceptance.** 1. Mapping green. 2. Area-literal grep clean. 3. Suggestions render in the alignment view (via T12).
**Scope.** SMALL.

### T14 — E2E walkthrough + visual proof

**What.** Drive one real person (Caroline) end to end: intake, both lenses derive, converge, life-audit, compare, blueprint + alignment render, one suggestion, one snapshot, and a re-run showing a diff. Capture screenshots.
**Why (L055).** Compile and unit tests do not prove the architecture executes; a real run does (observability + visual proof).
**Files:** `tests/e2e/walkthrough.spec.ts` (CREATE — Playwright), `docs/proof/` (CREATE — screenshots + log capture).
**Key detail.** Assert the observability logs from every op appear in order (proves each code path ran, not just compiled).
**Test contract.**
| Type | Verifies | File | Run |
|---|---|---|---|
| Integration (E2E) | full flow produces a blueprint and a non-empty alignment view | `tests/e2e/walkthrough.spec.ts` | `pnpm test:e2e walkthrough` |
**Observability.** Captures and asserts the full `[ops] …` log sequence.
**Adjacent work.** Self-contained.
**Acceptance.** 1. E2E green. 2. Screenshots saved in `docs/proof/`. 3. Log sequence shows ingest→derive→elicit→converge→compare→recommend→render→snapshot. 4. Caroline confirms the mirror "rings true" (the F5 wellbeing check, recorded).
**Scope.** MEDIUM.

---

## 14. Dependency Graph

See Critical Paths (§12). No cycles. T4 gates only UI (T12). T8 (Gate) wraps T2 and must land before any multi-subject read but does not block T5's single-subject unit tests.

## 15. 1000x Compliance Trace (L072)

| Check | Status | Evidence |
|---|---|---|
| L055 (Deepest Root) | PASS | §2 chain reaches Physics: the Note is the unit, not the system. |
| L063 (Category) | PASS | §3 collapses 11+ named instances to one machine. |
| L069 (Primitive) | PASS | §4/§8 closure test; designed 2 lenses + self-vs-life, §22 lists 8 emergent. |
| L029 (No Temporary) | PASS | No "for now" paths; astrology/HD deferral is a pack wave, not a shim. |
| L048 (Always 1000x) | PASS | Engine is system-count-agnostic from line one. |
| L076 (Build Now) | PASS | Primitive (T2/T3/T5) is Wave 1–2, not deferred. |
| L077 (No Intermediate) | PASS | §17. |
| L078 (Industry Floor) | PASS | §18. |
| L079 (Constraints) | PASS | 6 filters. |
| L080 (Generators) | PASS | 3 generators; one surviving region (§5). |
| L081 (Push) | PASS | §22/§24. |
| L082 (Explicit) | PASS | Every task has files, line/function targets, run commands. |
| L083 (Defaults) | PASS | Default packs are maximally capable but deletable (delete-the-default test). |
| Physics vs Society | PASS | No system/area/question/number in engine; conformance tests grep-enforce it. |
| SSOT | PASS | The Notes table is the single source; snapshots/derived state are computed from it. |
| P1–P7 | PASS | §16. |

## 16. Performance Contract (P1–P7)

Adapted honestly to a consumer web app; the 1-trillion-ops mandate is out of scope, but the structural-sharing discipline still applies.

**1. Change unit?** A single new Note.
**2. Change flow?** `new Note → (gate) → affected derive/converge/compare recomputed for that subject only → delta to the rendered view`. No "recompute everything."
**3. Data layout?** One append-only Notes table indexed by `(subject_id, facet_key, observed_at)`; identity preserved by `id`.
**4. Derived state?** Convergence, gaps, and suggestions are derived; each is recomputed per-subject on new relevant Notes, not globally. Cache keyed by subject + lens versions.
**5. Boundaries?** DB↔engine (query by subject), engine↔UI (render pack projection). Each carries typed Notes, never "refresh all."

| Primitive | How satisfied |
|---|---|
| P1 Structural sharing | Append-only store; snapshots share history, no copies. |
| P2 Incremental derived state | Per-subject recompute on relevant new Notes only. |
| P3 Flat side-maps | Convergence/gap caches keyed by subject, separate from the Notes table. |
| P4 Typed flat indexes | `(subject_id, facet_key, observed_at)` index. |
| P5 Delta publication | UI receives changed sections, not full re-render. |
| P6 Change propagation | New Note invalidates only its subject's derived caches. |
| P7 Static analysis | Conformance tests grep for Society-in-Physics at CI time. |

## 17. L077 Analysis: Skip Intermediate

| Intermediate | Why wrong | Final mechanism from day one |
|---|---|---|
| One table/module per system | Code change per system; outputs incomparable | One Note table, systems are packs (T2/T3) |
| Hardcoded life-area tiles | Rework when taxonomy changes | Taxonomy pack rows (T10) |
| Third-party charting lib with bundled interpretations | Legal exposure + locked copy | Own computation + own copy packs (§10, T6) |
| Update/delete Notes | Loses history, breaks snapshots + consent audit | Append-only + retraction (T2) |

## 18. L078 Analysis: Industry Standard Is The Floor

**What the industry does:** single-system apps (Co-Star = astrology only, MyBodyGraph = HD only); each insists it is the whole truth; personality tests give a static type and stop.
**What the best do:** The Pattern translates one system into warm plain language; CHANI adds daily ritual and gentle UX.
**What all still get wrong:** (1) siloed to one system, no cross-system convergence; (2) no measured relationship to the person's actual life; (3) no honest handling of disagreement; (4) no longitudinal alignment tracking; (5) no consented population layer.
**The 1000x design:** multi-system by construction, convergence as the headline signal, life-alignment measured and tracked, disagreement surfaced not hidden, and a consent-gated aggregate that makes the meta-code question answerable. All five gaps closed by the same primitive.

## 19. Risk Registry (FMEA)

| # | Risk | S | P | D | RPN | Pri | Mitigation |
|---|---|---|---|---|---|---|---|
| R1 | Society leaks into engine (a system name in code) | 9 | 5 | 3 | 135 | P2 | Conformance grep tests in CI (T2/T3/T5/T9/T10/T13). |
| R2 | Legal exposure from trademarked terms/copyrighted text | 10 | 4 | 4 | 160 | P1 | Own computation + own copy; trademark-term grep (T6); legal review before public launch. |
| R3 | Privacy breach of birth/reflection data | 10 | 3 | 5 | 150 | P1 | Fail-closed Gate (T8); consent as retractable Note; aggregates only anonymized. |
| R4 | Convergence looks like magic but can't show its parts | 7 | 4 | 4 | 112 | P2 | Every throughline Note links sources (T9); UI expand (T12). |
| R5 | Overclaiming (prediction/fortune) | 8 | 4 | 3 | 96 | P2 | F5 enforced in copy packs; wellbeing-only claim; T14 records the "rings true" check, not accuracy. |
| R6 | Numerology math wrong | 5 | 4 | 2 | 40 | P3 | Golden tests (T6). |

## 20. Acceptance Criteria (whole plan)

1. Delete every pack in `packs/`; the app boots and all ops run empty (delete-the-default test).
2. Add a brand-new lens pack the codebase has never seen; `derive` runs it with zero engine change.
3. Conformance greps find no system name, life-area literal, question, or numeric threshold in `lib/` engine code.
4. A real person completes intake → blueprint + alignment view, with every claim expandable to sources (T14 E2E green + screenshots).
5. Consent retraction denies reads on the next request (T8 adversarial green).
6. The same `compare` function scores a person-vs-role fixture with no new code (T10 adversarial green).
7. Trademark-term grep is clean across `packs/`.

## 21. What Is NOT In Scope (Already Correct)

| Item | Why already correct |
|---|---|
| No per-system modules | Systems are packs; adding one is data, not code. |
| No versions/history table | Append-only store makes snapshots a timestamp (T11). |
| No hardcoded taxonomy | Life areas are a pack (T10). |
| Astrology / Human Design lenses | Deferred as a pack wave; requires only new packs + legally-clean chart math, zero engine change. Their absence in v1 is correct, not debt. |
| Cross-person research/Aggregate | Emergent (§22); v1 needs no aggregate code to be complete. |

## 22. Becomes Possible After This Plan (Emergent — L081 ceiling)

| Emergent capability | Why free after this plan |
|---|---|
| Astrology / HD / Gene Keys / Enneagram / any future system | New lens pack only; engine unchanged. |
| Hiring reflection | `compare(candidate, role)`; role is a Subject; new Render only. |
| Relationship / couples fit | `compare(person, person)`; new Render only. |
| Team composition | `aggregate` over member Notes; the Aggregate op is defined, v1 just doesn't ship a UI for it. |
| Founder-idea fit | Idea profiled as a Subject; `compare`. |
| Longitudinal fulfillment tracking | Already built (T11 diff); needs only a trend Render. |
| The meta-code research map | `aggregate` across consented, anonymized subjects; the honest, answerable version of your biggest ambition. |
| Personal Brand Builder / Product Lab crossover | Brand/product is a Subject; same machine. |

## 23. Audit Trail

> NON-NORMATIVE. Historical record only. Live spec above wins on any conflict.

### Round 1 — 2026-07-18
**Author:** Claude (Opus 4.8), single-pass authoring from the primitives capture.
**Findings:** none integrated yet; pre-audit draft.
**Next:** recommended independent adversarial convergence (a second agent tries to find a feature that cannot be expressed as `compose(op, op)`, or a Society leak in the task specs) before promotion to APPROVED.

## 24. Ceiling You Haven't Hit Yet (L081)

The ceiling is §22: every capability there falls out of the same primitive with zero new engine code, which is the proof the L069 primitive is correct. v1 deliberately ships the smallest set (two lenses, self-vs-life, one render) that exercises all ten operations end to end, so the ceiling is proven reachable before it is climbed.

---

*Prepared for Caroline Grace, Product & Prosper. 2026-07-18. Method: Jibran master files, universal rules only. This is a plan, not an implementation.*
