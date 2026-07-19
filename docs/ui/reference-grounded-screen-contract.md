# Reference-Grounded Screen Contract — The Alignment Engine v1

**Task:** T4 (Wave 1). **Status:** author-complete; live Mobbin capture is the one
gated step (see §10). **Governs:** all UI work — the intake/question flow, the
one-page blueprint, the alignment view, and the consent screen. UI
implementation (T12) is **illegal until this contract's reference set is
captured**. "Make it clean/modern/pretty" is a hard rejection; the screens are
derived from named references, not taste.

> **Honesty note (F2 / state-what-is-true).** The screen anatomy below is
> derived from the **publicly documented, widely-reproduced** interaction
> patterns of the named apps. The one step this document does **not** yet
> contain is the captured Mobbin artifact set (each screen's `mobbin_url` +
> screenshot), because this session has no Mobbin MCP access. §10 specifies the
> exact searches to run to produce those artifacts. No reference URL is
> fabricated here — an invented `mobbin_url` would be worse than an honest gap.

---

## 1. App truth (what the screen renders)

| Thing | Truth (Wave 1) |
| --- | --- |
| Data source | The append-only **Note store** (`lib/notes/store.ts`, `migrations/0001_notes.sql`). Every visible claim is one or more Notes. |
| Content source | **Packs** in `packs/` (`lens`, `prompt`, `taxonomy`, `render`, `config`). Life-areas, questions, tone labels, and every human sentence come from pack data, never from component code. |
| Operations behind screens | Elicit (intake), Derive (lenses), Converge (throughline), Compare (alignment), Recommend (moves), Render (the View). Wave 1 ships none of the screens; it ships the contract they must obey. |
| Identity | Clerk. The person owns their profile; consent is a Note the Gate honors (T8). |

## 2. Package job (plain words — the person's words, not ours)

> **"Show me who I am in a way I actually recognize, and show me honestly where
> my life does and doesn't match it."**

Sub-jobs, in the person's language:

- "Ask me about myself without making it a chore."
- "Tell it to me straight and warm, not in jargon or mysticism."
- "When the readings disagree, don't hide it — ask me what rings true."
- "Show me where my real life is off from who I am, and one small thing to do."
- "Let me see why you said that" (every claim opens to its sources).

## 3. Capability inventory (what the screens must expose)

| Capability | Backed by | Screen surface |
| --- | --- | --- |
| Adaptive intake | Elicit over a `prompt` pack; answers → Notes | Intake / question flow |
| Multi-system reading | Derive over `lens` packs | Blueprint (translated) |
| Throughline + disagreement | Converge → throughline/disagreement Notes | Blueprint (headline + honest conflicts) |
| Life-area alignment gap | Compare over a `taxonomy` + `config` rubric | Alignment view |
| Small next move | Recommend over a `suggestion` pack | Alignment view (one move per top gap) |
| "Why?" decomposition | Every derived Note links its source Notes | Expand control on any claim |
| Consent | Gate over consent Notes | Consent screen; revoke control |
| Change over time | Snapshot diff (T11) | (Later) trend on the alignment view |

## 4. Reference inventory (the exact screens — reproduce this set)

Open each in **Mobbin** (`mcp__mobbin__search_screens` / `search_flows`) and cite
each screen's `mobbin_url` in §10 when captured. Each reference is chosen for one
specific decision, not vibes.

| # | App | Exact screen / flow | What we take from it |
| --- | --- | --- | --- |
| R1 | **The Pattern** | Profile / "your nature" reading screen | How to translate a system into plain, warm language a person recognizes; long-form reading typography; sectioned self-portrait. |
| R2 | **CHANI** | Onboarding birth-data capture + daily reading | Gentle birth-data intake sequencing; one-thing-per-step onboarding; calm daily surface. |
| R3 | **Co-Star** | Chart + "your day" | Dense-but-legible typographic hierarchy; confident short lines; restraint with color. |
| R4 | **Finch** | Daily check-in flow | Low-friction single-question check-in; encouraging, non-clinical tone. |
| R5 | **How We Feel** | Feeling check-in grid/sequence | Calm sequencing of a self-report without overwhelming choice. |
| R6 | **Reflectly** | Journal / reflection prompt flow | One prompt at a time; soft progression; reflective (not quiz) framing. |
| R7 | **Sanctuary** | Conversational onboarding | Chat-like intake that feels like being asked, not surveyed. |
| R8 | **Linear** | Any dense list / detail with quiet chrome | The honest, non-mystical "middle" posture; restraint; content-first surfaces. |
| R9 | **Reclaim** | Dashboard / balance view | Neutral, grounded framing of a "how aligned are you" measure without gamified judgement. |

**Reproduction searches (run these in Mobbin, iOS + Web):**
`the pattern profile`, `chani onboarding`, `chani daily`, `co-star chart`,
`finch check in`, `how we feel check in`, `reflectly journal`,
`sanctuary onboarding`, `linear list`, `reclaim dashboard`.

## 5. Screen anatomy (derived from the references)

### 5.1 Intake / adaptive question flow  *(R2, R4, R5, R6, R7)*

- **Layout:** one question per screen, centered, generous vertical space. A thin
  top progress indicator (no numeric "3 of 40" pressure). Answer control sits
  directly under the question.
- **Density:** exactly one primary action visible. No secondary noise. (The
  method's "one thing on the screen at a time.")
- **Typography:** question in a calm serif or humanist sans at reading size;
  helper text one step down in weight and tone.
- **Motion:** answered question slides out, next slides in; never a jarring
  reload. Back is always available and lossless.
- **Framing:** reflective, not a quiz. Copy comes from the `prompt` pack body.
- **Adaptivity:** the next question is chosen by Elicit from prior Notes; the UI
  shows no branching machinery.

### 5.2 One-page blueprint  *(R1, R3)*

- **Structure:** a headline "throughline" at the top (where systems converge),
  then plain-language sections for the facets. Long-form, warm, recognizable.
- **Honest conflict block:** where lenses disagree, a distinct, calm block that
  names the disagreement and offers "what rings true?" — never averaged away.
- **Every claim is expandable** to its source Notes (see §6 primitive).
- **Hierarchy:** one clear focal line per section; supporting detail below it.

### 5.3 Alignment view  *(R8, R9)*

- **Structure:** life areas (from the `taxonomy` pack) as rows, each showing the
  gap between who-you-are and how-you-live. Neutral framing — a distance, never a
  grade or a rank.
- **One move:** the top gap(s) each show a single suggested small move
  (Recommend). No backlog, no overwhelm.
- **Tone:** grounded and non-mystical (the deliberate "middle" posture).

### 5.4 Consent screen  *(R2 onboarding calm, R8 restraint)*

- Plain statement of what is stored and why; explicit grant; a visible, always-
  reachable **revoke**. Fail-closed: nothing cross-person reads without a grant.

## 6. Shared primitive inventory (build once, reuse)

| Primitive | Purpose | Notes |
| --- | --- | --- |
| `QuestionStep` | one-question intake step | Renders a `prompt` pack item; emits an answer Note. |
| `ClaimText` | a plain-language line | Never contains internal vocabulary. |
| `NoteExpand` | expand any claim → its source Notes | The "why?" primitive (spec T12 file). The F2 guarantee made visible. |
| `AreaRow` | one life-area alignment row | Data-driven from the taxonomy pack; no hardcoded tiles. |
| `ToneBadge` | agree/disagree/among tone | Data-driven decoder: raw key → `{ label, tone }`. No `if (status === …)`. |

Any primitive missing at build time is elevated to the shared UI layer, never
duplicated inside one screen.

## 7. Translation boundary (L114/L118 — non-negotiable)

Internal vocabulary **must never** appear in product UI. Banned on-screen strings:
`Note`, `Notes`, `Derive`, `Ingest`, `Elicit`, `Converge`, `Compare`, `Render`,
`Gate`, `facet`, `facet_key`, `lens`, `lens pack`, `pack`, `provenance`,
`subject_kind`, `signal`, `confidence`. The person sees plain language only. The
T12 vocab conformance test (`tests/ui/vocab.test.ts`) grep-enforces this against
rendered DOM.

## 8. Generic / data-driven gate (L063/L090)

- Life areas render from **taxonomy pack rows**, not hardcoded tiles.
- Convergence/agreement tone is a **data-driven decoder** (raw key →
  `{ label, tone }`), never a closed TS union and never `if (status === "agree")`.
- Every human sentence is **pack copy** (F6 legal), authored by us, using no
  system's trademarked terms.
- No system name, life-area literal, or question string appears in any component.

## 9. Render-state matrix (every screen handles all of these)

| State | Intake | Blueprint | Alignment | Consent |
| --- | --- | --- | --- | --- |
| Empty (no answers) | first question | "let's begin" prompt, no fabricated reading | no areas yet | grant ask |
| Sparse (one lens) | continue | partial blueprint, honestly partial | few areas | — |
| Dense (multi-lens converged) | done state | full throughline + conflicts | all areas + moves | — |
| Loading | skeleton question | skeleton sections | skeleton rows | — |
| Error | retry, keep answers | "couldn't load", no fake content | same | fail-closed deny |
| Offline | queue answer, no data loss | last-known, marked stale | last-known | deny new grants |
| Mobile | single column, thumb-reachable action | single column | stacked rows | single column |
| Desktop | centered max-width column | max-width reading measure | rows with room for "why" | centered |

## 10. Visual proof path (how T4 fully closes, and how T12 closes)

**Remaining gated step for T4 (needs Mobbin access):**
run the §4 searches in Mobbin, capture each reference screen, and append a table
here of `#, app, screen, mobbin_url, screenshot-path`. This is the only piece of
T4 that cannot be produced without the Mobbin account; everything else in this
contract is complete. (Alternative if Mobbin is unavailable: capture the
equivalent public screens via the in-app browser / Playwright and cite those
URLs instead — still named screens, never vibes.)

**T12 (later wave) closes with:** in-browser drive of the real flow + saved
screenshots in `docs/proof/`, matched against §5 anatomy. Compile + unit tests do
**not** close a UI task (per the UI reference lock).

---

*Prepared for the Alignment Engine v1, Wave 1 · T4. Method: Jibran UI reference
lock, universal rules only.*
