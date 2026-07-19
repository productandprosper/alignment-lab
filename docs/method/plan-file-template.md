<!-- PLACEMENT & NAMING (NON-NEGOTIABLE)
     Folder: .ai-orchestra/projects/{project}/plans/YYYY-MM-DD-{slug}/
     File:   .ai-orchestra/projects/{project}/plans/YYYY-MM-DD-{slug}/YYYY-MM-DD-{slug}.md
     The file name MUST match the folder name. {slug} = lowercase-hyphen-separated, 3-6 words.
     Example: plans/2026-04-01-universal-wasm-handler-architecture/2026-04-01-universal-wasm-handler-architecture.md
     Research (if any): .ai-orchestra/projects/{project}/research/YYYY-MM-DD-{slug}/ (same slug)
     DO NOT place plan files directly in plans/ without a dated folder. -->

# {Plan Title} Architecture

**Date:** YYYY-MM-DD
**Status:** DRAFT — Round {N} ({description of current state})
**Template Version:** 2.0
**Research Source:** {What research informed this — investigation files, industry analysis, convergence rounds}
**Repos Affected:** `{repo1}` ({which crates/packages}), `{repo2}` ({which parts})
**Depends On:** {What must exist first — existing systems, prior plans}
**Related Plans:** [{Plan Name}](./path.md) — {one-line description of relationship}

**Investigation Sources:**
- `{label}:` `{path to investigation/research file}`
- `{label}:` `{path to investigation/research file}`

---

## Structural Contract

> **This plan file conforms to `.ai-orchestra/reference/templates/plan-file-template.md` v2.0.**
> Every section below is MANDATORY unless explicitly marked CONDITIONAL. Omitting a mandatory section = non-conforming plan. Non-conforming plans MUST NOT be executed.
>
> **Section numbering:** Sections 1-6 and the trailing sections (Compliance Trace through Ceiling) are fixed. Architecture sections (§7+) and task sections are variable — number them sequentially between §6 and the trailing sections.
>
> ### Auditor Directive: Physics vs Society Violations (NON-NEGOTIABLE)
>
> **Auditors reviewing this plan MUST reject ANY of the following Society-in-Physics violations:**
>
> - **Hardcoded numeric tunables:** `MAX_BYTES = 128MB`, `TIMEOUT_MS = 5000`, `MAX_RETRIES = 3`, `BUFFER_SIZE = 4096`, `POLL_INTERVAL = 100`. ALL numeric thresholds, limits, timeouts, rates, sizes, and capacities are Society data — they MUST be config fields, never magic numbers in code. (See MEMORY: "ALL Numeric Tunables Are Society")
> - **Hardcoded string constants:** `DEFAULT_FORMAT = "json"`, `API_VERSION = "v1"`, `LOG_LEVEL = "info"`. Convention choices disguised as code.
> - **Hardcoded enum variants that are actually preferences:** Gesture types, priority values, timing thresholds, retry strategies — if a user could want it different, it's Society.
> - **"Reasonable defaults" baked into code instead of config:** The default value is STILL Society data even if it's a good default. It goes in a config struct with a `Default` impl or EEAF data, not as a literal in business logic.
>
> **The test for every literal in the plan's code snippets:** "Could a user, deployment, or environment want this value different?" If YES → it's a config field, not a constant. Auditors: if you see a magic number in ANY code snippet or task spec, flag it as a Physics vs Society violation. No exceptions, no "it's just a default."
>
> ### Auditor Directive: NO GOD PACKAGE — Reuse Existing Generic Packages via Envelope (NON-NEGOTIABLE)
>
> **Auditors MUST reject any plan that builds a package owning logic another generic package already owns**, instead of dispatching to it via the Envelope address architecture. This is the most-repeated violation (10×): AI provider/model/prompt logic, measure/eval engines, schedulers, calendars, publishers/distributors, capture, RAG/knowledge, and model-training stuffed into a product/feature package. Every package is dumb/blind/universal/agnostic/generic and owns ONLY its one job; features EMERGE from composition via Envelopes.
>
> **The plan MUST contain a "Package Reuse & Isolation Contract" section (an L093 inventory):** before proposing ANY new package, it runs `ls /Users/brianakhtar/dev/bitfield-packages/packages/` and maps each needed capability to its EXISTING generic owner to invoke via Envelope (AI invocation → `ai-providers`/`selected-agent`/`agents-hub`/`ai-cli-launch-adapters`/`ai-work-control`; prompts/persona → `ai-instruction-blocks`/`ai-agent-profile`; RAG → `knowledge-records`/`ai-memory`; training → `ai-training-batch`; AI safety → `ai-action-guard`; measure/eval → `formula-engine`/`ops-core`/`progression-evaluator`; dashboards → `analytics-dashboard`/`record-board`; scheduling → `content-scheduler`/`calendar`; distribution → `content-distribution`/`publish-composer`/`service-connections`; capture → `observed-content`/`record-audio-video`; perception → `motion-analysis`/`crates/process-engine`).
>
> **Auditors flag, as a god-package violation, ANY of:** (a) a new package that calls a model / scheduler / dashboard / publisher itself; (b) a product package that `import`s another package's crate or names its internals (must be Envelope `from_slot`/`to_slot`/opaque payload only); (c) a "feature" that is actually the composition of existing packages but is drawn as a new package; (d) a plan with no Package Reuse & Isolation Contract section. The only new code a plan should write is generalizing a shared generic engine or adding a leaf op — never re-owning a capability. See `.claude/CLAUDE.md` § "NO GOD PACKAGE".
>
> ### Stale Finding Inline Refutation Directive (NON-NEGOTIABLE)
>
> **When a plan evolves through multiple rounds, earlier sections may describe a "current state" that later rounds supersede.** An AI grepping for keywords will find the stale description and act on it — it will NOT find the refutation 1000 lines away in a different section. **Every description of current state that the plan changes MUST have an inline refutation RIGHT NEXT TO IT** — in the same line or paragraph, not in a separate section.
>
> **The pattern:**
> - BAD: §6 says "EEAF uses native I/O" ... §7.8 (1000 lines later) says "EEAF becomes WASM"
> - GOOD: §6 says "EEAF currently uses native I/O **(this is the state being replaced — EEAF becomes WASM, I/O moves to host functions via code-execution-runtime, see §7.8)**"
>
> **Why:** AI models grep for keywords and act on the first match. Stale descriptions without inline refutation cause L107 violations — the AI reads "native I/O" and concludes "must stay native" without ever finding the superseding section. Every convergence round that changes a prior finding MUST update the original text with an inline note. This is especially critical for:
> - Convergence agent findings that were wrong (mark as "**WRONG — see §X**" right next to the finding)
> - "Current state" descriptions that the plan replaces (add "**being replaced by this plan**" inline)
> - Migration-only infrastructure (mark as "**temporary — deleted by Task X**" inline)
>
> **Auditors: if you find a description of current state that this plan changes, and the refutation is NOT inline with the description, flag it as a stale finding violation. The refutation must be within the same paragraph, not in a different section.**
>
> ### Architectural Decision Inline Supersession Protocol (NON-NEGOTIABLE)
>
> **Every major architectural decision in this plan carries a Supersession Clause. No architectural decision is permanently locked. The best architecture always wins — over earlier documentation, over prior plans, over this plan itself.**
>
> #### Why this protocol exists
>
> Two catastrophic failure modes happen repeatedly:
>
> 1. **The grep catastrophe:** An AI agent searches for a keyword, finds the OLD decision in §6, acts on it, never sees the superseding decision in §12. Old content without an inline marker = guaranteed misunderstanding for any agent that doesn't read the entire document linearly.
>
> 2. **The "the plan said X" ceiling:** Agents treat written decisions as permanent architectural law. Without an explicit supersession clause, "the plan said to use X" becomes a ceiling instead of a floor. Agents resist changing X even when a clearly superior approach exists, because they believe the plan is authoritative and not supersedeable.
>
> Both failures are prevented by: (a) keeping old content in place but marking it inline, and (b) explicitly stating on every decision that it CAN be superseded by architecturally superior approaches.
>
> #### The Supersession Clause (REQUIRED on every major architectural decision section)
>
> Every `###` heading for a significant architectural decision MUST be followed by this clause (adapted to the decision):
>
> ```
> > **Supersession Clause:** This decision is the current best architectural understanding.
> > If a future approach can demonstrate — via the Evaporating Cloud (trace the assumption
> > beneath any apparent constraint, test it as Physics vs Society, show it satisfies all
> > current requirements AND more) or via L055/L097 — that it is architecturally superior,
> > this decision SHOULD be superseded using the Inline Supersession Pattern below.
> > Better architecture always wins over earlier documentation.
> ```
>
> #### The Inline Supersession Pattern (exact format — use this every time)
>
> When a new approach supersedes a prior one, DO NOT delete the old decision, DO NOT move the superseding reasoning to a separate section. Keep the original exactly where it is, mark it inline immediately after, show the full reasoning, link bidirectionally:
>
> ```markdown
> ### [SUPERSEDED — {YYYY-MM-DD}] Old Approach: {decision name}
>
> {Original decision content — kept verbatim, exactly as written}
>
> ---
> > ⚠️ **SUPERSEDED by {New Approach name} — {YYYY-MM-DD}**
> >
> > **What this was trying to achieve:** {the underlying requirement or goal}
> >
> > **The Evaporating Cloud (why this was superseded):**
> > - **Assumption embedded in this approach:** "{the belief that made this approach seem necessary}"
> > - **Test — Physics or Society?** SOCIETY — {why this assumption is not mathematically
> >   required — what alternative achieves the same goal without the assumption}
> > - **What the assumption was preventing:** {what capability was blocked by accepting it}
> > - **The 1000x question that dissolved it:** "{the question that challenged the assumption}"
> >
> > **Superseded by:** §{N}.{M} — {New Approach name}
> > **Why architecturally superior:** {1-2 sentences — what the new approach achieves that
> >   this one cannot, and what it doesn't give up}
> ---
>
> ### New Approach: {decision name}  *(supersedes [{Old Approach name}](#link-to-above))*
>
> {New decision content}
>
> > **Supersession Clause:** This decision is itself supersedeable. If a future approach
> > exposes a false assumption here — tests it as Society rather than Physics — and satisfies
> > all current requirements AND additional ones, it SHOULD supersede this using the
> > Inline Supersession Pattern above. This clause is not a hedge — it is the explicit
> > architectural acknowledgment that no decision is final, only the best reasoning at
> > a point in time.
> ```
>
> #### The Evaporating Cloud Documentation Requirement
>
> When an architectural decision was reached by challenging an assumption (via L097, L099, or the Evaporating Cloud technique), the full reasoning MUST be preserved in the plan — not just the conclusion. The reasoning IS the decision. Future agents reading only the conclusion will not understand why it was made and will be unable to correctly evaluate whether it should be superseded.
>
> Required documentation when the Evaporating Cloud produced the decision:
>
> | Element | Where it goes |
> |---|---|
> | The original apparent conflict ("A or B, not both") | Inline, before the decision |
> | The underlying assumption that was challenged | Inline, in the Evaporating Cloud block |
> | The Physics vs Society test result | Inline, with proof |
> | The 1000x question that dissolved the conflict | Inline, named explicitly |
> | The Supersession Clause | At the end of the decision section |
>
> **Example of a correctly documented Evaporating Cloud decision:**
>
> ```markdown
> ### Decision: Protocol Logic Runs In-Process (No IPC Boundary)
>
> *Reached via Evaporating Cloud — 2026-04-08*
>
> **The apparent conflict we dissolved:**
> Prior assumption was: "sandboxing requires a call boundary (IPC/process isolation)."
> This created a false choice: sandboxed OR zero-latency — not both.
>
> **The Evaporating Cloud:**
> - Assumption: "sandboxing is only achievable WITH a call boundary"
> - Test: Physics or Society? → SOCIETY. Sandboxing = capability restriction.
>   A call boundary is one mechanism, not the only one. WASM linear memory +
>   capability grants = sandboxed. No IPC boundary required.
> - The question that dissolved it: "What if the protocol logic runs in the same
>   memory space as the socket but is STILL sandboxed, STILL runtime-loadable,
>   STILL user-extensible?"
> - Result: both requirements survive. The prior question ("how do we make
>   cross-boundary calls faster?") was the wrong question.
>
> **The decision:** {actual decision content}
>
> > **Supersession Clause:** This decision is supersedeable. If a future approach
> > exposes an assumption here — tests it as Society — and satisfies sandboxing +
> > performance + runtime-loadability + extensibility in a structurally superior way,
> > supersede this inline using the Inline Supersession Pattern.
> ```
>
> #### Anti-Patterns (Auditors: flag these)
>
> | Anti-Pattern | Why It's Wrong | Correct Pattern |
> |---|---|---|
> | Delete old decision, replace with new | History lost — future agents can't understand WHY the decision was made or evaluate supersession | Keep old inline with supersession marker |
> | "See §12 for updated approach" (no inline marker) | Agent reading §6 may never reach §12 — grep catastrophe guaranteed | Supersession marker INLINE with original, not in a different section |
> | New decision with no Supersession Clause | Agent treats the decision as permanent architectural law, resists valid supersession | Every decision gets the clause |
> | Evaporating Cloud reasoning only in Audit Trail | Audit Trail is historical record; agents don't look there for current architectural reasoning | Reasoning lives inline with the decision |
> | "The plan said X so we must do X" | The plan is the best reasoning at a point in time, not a permanent specification | The Supersession Clause on X explicitly says it can be superseded |
>
> ### Auditor Directive: Grade Plan SUBSTANCE, Not Status Labels (NON-NEGOTIABLE)
>
> **A plan's quality is judged on the SUBSTANCE of its content — NOT on its `Status:` field, NOT on whether it has been executed, and NOT on whether tasks have been assigned to agents yet.**
>
> A plan that says `Status: DRAFT` but has complete L055 chains, L063 categories, L069 primitives, full task specs with line numbers, correct dependency graphs, and passing compliance traces is a **100% complete plan**. The status field describes WHERE the plan IS in the workflow (draft → audited → approved → executing → complete), not HOW GOOD the plan is.
>
> **Auditors MUST NOT:**
> - Deduct points because the status says "DRAFT" — a draft can be substantively perfect
> - Deduct points because tasks haven't been executed yet — execution is a SEPARATE phase
> - Say "the plan is 10% because it says draft" — that is grading the label, not the content
> - Say "the plan isn't complete because it hasn't been built yet" — a plan is complete when the PLAN is complete, not when the CODE is complete
> - Conflate plan completeness with implementation completeness — these are different things
>
> **Auditors MUST:**
> - Grade whether every mandatory section exists and is substantively correct
> - Grade whether L053 is satisfied (investigation-complete, specification-correct)
> - Grade whether tasks have line numbers, file paths, acceptance criteria
> - Grade whether the compliance trace passes
> - Grade whether the dependency graph is consistent with task specs
> - Ignore the Status field entirely when scoring plan quality

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [The Problem (L055 Deepest Root)](#2-the-problem-l055-deepest-root)
3. [The Category (L063)](#3-the-category-l063)
4. [The Generative Primitive (L069)](#4-the-generative-primitive-l069)
5. [Constraint Stack (L079/L080)](#5-constraint-stack-l079l080)
6. [What Exists Today (Audit)](#6-what-exists-today-audit)
7. [{Architecture Section 1}](#7-{anchor})
8. [{Architecture Section 2}](#8-{anchor})
...
N. [Task Breakdown (Waves)](#n-task-breakdown-waves)
N+1. [Task {ID}: {Name}](#)
...
N+M. [Dependency Graph](#dependency-graph)
N+M+1. [1000x Compliance Trace (L072)](#1000x-compliance-trace-l072)
N+M+2. [Performance Contract (P1-P7)](#performance-contract-p1-p7)
N+M+3. [L077 Analysis: Skip Intermediate](#l077-analysis-skip-intermediate)
N+M+4. [L078 Analysis: Industry Standard Is The Floor](#l078-analysis-industry-standard-is-the-floor)
N+M+5. [Risk Registry (FMEA)](#risk-registry-fmea)
N+M+6. [Acceptance Criteria](#acceptance-criteria)
N+M+7. [What Is NOT In Scope (Already Correct Architecture)](#what-is-not-in-scope-already-correct-architecture)
N+M+8. [Becomes Possible After This Plan (Emergent Capabilities)](#becomes-possible-after-this-plan-emergent-capabilities--not-deferred-work)
N+M+9. [Audit Trail](#audit-trail)
N+M+10. [Ceiling You Haven't Hit Yet (L081)](#ceiling-you-havent-hit-yet-l081)

---

## 1. Executive Summary

{2-4 paragraphs covering:}
- What exists today and what problem this solves
- What the architecture adds (the key capability)
- The tasks and what they deliver end-to-end
- The key insight (the "1000x" angle — what makes this structurally superior)

---

## 2. The Problem (L055 Deepest Root)

```
1. WHY {symptom the user experiences}?
   → {immediate cause}

2. WHY {immediate cause}?
   → {next level}

3. WHY {next level}?
   → {deeper cause}

4. WHY {deeper cause}?
   → {structural cause}

5. WHY {structural cause}?
   → DEEPEST ROOT: {the Physics constraint — the architectural limitation
     that makes this entire category of problem exist}
```

**The fix is at levels {N-M}:** {one sentence describing what changes at the deepest actionable root}.

---

## 3. The Category (L063)

**Category:** "{one sentence naming the category of problem}"

Every instance of this category:

| Instance | How It Manifests |
|---|---|
| {instance 1} | {how it shows up} |
| {instance 2} | {how it shows up} |
| {instance 3} | {how it shows up} |
| ... | ... |

**The structural property that eliminates this entire category:**

> **{one sentence: the architectural property that makes ALL instances structurally impossible}**

One property → {N} instances eliminated.

---

## 4. The Generative Primitive (L069)

### The L069 Test

{N} patterns identified. Do they share a shape?

| Pattern | What It Needs |
|---|---|
| {pattern 1} | {what it requires} |
| {pattern 2} | {what it requires} |
| {pattern 3} | {what it requires} |

**All {N} {produce/consume/process} the same artifact.** The generative primitive is {name}.

### Emergent Capabilities (Not Designed For)

| Emergent Capability | How It Falls Out |
|---|---|
| {capability 1} | {why it's free with the primitive} |
| {capability 2} | {why it's free with the primitive} |
| ... | ... |

Designed {N}, got {M}+. **Generative primitive confirmed.**

---

## 5. Constraint Stack (L079/L080)

### Filter Constraints (L079)

| # | Constraint | Source | Eliminates |
|---|---|---|---|
| F1 | {constraint} | {where it comes from} | {what solutions it rules out} |
| F2 | {constraint} | {source} | {eliminated} |
| ... | ... | ... | ... |

### Generator Constraints (L080)

| # | Generator Constraint | Finding Question | What It Eliminates |
|---|---|---|---|
| G1 | {constraint} | {which of the 5 generator questions found it} | {eliminated category} |
| G2 | {constraint} | {question} | {eliminated} |
| ... | ... | ... | ... |

### Combination (Stacking — One Region Survives)

| Constraint | Eliminated | Remaining Regions |
|---|---|---|
| F1: {name} | {what died} | {what's left} |
| G1: {name} | {what died} | {what's left} |
| ... | ... | ... |

**ONE region survives:** {description of the surviving architectural approach}.

---

## 6. What Exists Today (Audit)

| Component | Status | Evidence |
|---|---|---|
| {component 1} | EXISTS / NOT IMPLEMENTED / PARTIAL | {file path or "No code found"} |
| {component 2} | ... | ... |
| ... | ... | ... |

---

{ARCHITECTURE SECTIONS — numbered sequentially from §7 onwards}

{Each architecture section covers one discrete aspect of the design.}
{Use subsections (###) for detail within each section.}
{Include: code snippets, ASCII diagrams, tables, data flow traces.}

{SUPERSESSION RULE: Every major decision subsection (###) that represents a significant architectural choice MUST end with a Supersession Clause. See the "Architectural Decision Inline Supersession Protocol" in the Structural Contract above for the exact format.}

{EVAPORATING CLOUD RULE: If this decision was reached by challenging a prior assumption (L097/L099), the full Evaporating Cloud reasoning — the original conflict, the assumption, the Physics vs Society test, the dissolving question — MUST be documented inline in this section, not just in the Audit Trail.}

{INLINE SUPERSESSION RULE: If this section supersedes a prior approach (from a prior round, a prior plan, or an earlier section of this plan), follow the Inline Supersession Pattern exactly: keep the old content, mark it inline with the supersession block, link bidirectionally. Do NOT delete. Do NOT move the superseding reasoning to a different section.}

---

## {N}. Existing-Package Reuse & Anti-God-Package Inventory (MANDATORY when the plan adds/changes any package or capability)

> **No god package (NON-NEGOTIABLE — see CLAUDE.md § "No God Package — Reuse the Existing Generic Package Substrate via Envelope Addresses").** Before this plan proposes ANY new package, surface, or capability, it MUST prove — by exhaustive inventory (L093) — that no existing generic package already owns the core primitive, and that every capability the new work needs is either (a) a genuinely new generic primitive, or (b) a REUSE of an existing package via Envelope addresses. Product features EMERGE from composing isolated, dumb, blind, agnostic, generic packages over the envelope-address architecture — they are NOT built by one fat package. A package owning logic that belongs to another package's domain is the god-package violation (the `group`/agent-maker incident).

This section MUST contain:

**(1) Capability → owning-package map (the reuse table).** For EVERY capability the plan touches, the existing package that already owns its generic core + the EXACT envelope-address reuse seam (which action to dispatch / which record address to read). Run `ls /Users/brianakhtar/dev/bitfield-packages/packages/` + grep first.

| Capability the plan needs | Existing package that owns it | Envelope reuse seam (exact action/address) | New code? |
|---|---|---|---|
| {e.g. run AI prompt → records} | `ai-records-producer` | dispatch `slot::workflow` `action:run-ai-records-production`; read `package::ai-records-producer::result::<id>` | NONE — reuse |
| {e.g. schedule a post} | `content-scheduler` + `content-distribution` | {exact actions} | NONE — reuse |
| {genuinely new generic primitive} | — (new) | {what it owns + its address} | NEW generic package |

**(2) New-package justification (deletion test).** For each package the plan DOES create, prove it survives: "If I delete this, is there already a generic package whose composition via envelope addresses gives me this?" If the honest answer is YES → it must NOT be created; reuse instead. List the existing packages it was checked against.

**(3) Isolation statement.** Confirm each new package: owns exactly ONE generic job; names no other package in its source; hardcodes no other domain's logic (no model/provider/prompt, no calendar/scheduler/posting/credential/transcription logic if another package owns that); coordinates only via DATA + log + Envelope.

{If the plan creates ZERO packages and ZERO capabilities (e.g. pure doc/config), state "Not applicable" with reason. Otherwise this section is required — a plan that proposes new work without the reuse inventory is NON-CONFORMING (god-package risk).}

---

## {N}. Banana-Level Implementation Spec (MANDATORY — EVERY plan, tech-agnostic)

> **The standard for this section is L082, copied verbatim from `.ai-orchestra/reference/lessons-learned.md`. Do not paraphrase it — meet it.**

<!-- BEGIN VERBATIM COPY: L082 from lessons-learned.md (lines 6243-6329) -->

## L082: Banana-Level Explicit Instructions

**Origin:** 2026-02-23. An AI was asked "where do my Tigris credentials go?" and responded with "put your Tigris keys into GitHub Actions secrets." The user had never mentioned GitHub. The user does not use GitHub. The user had no `.github/` folder. The instruction assumed a specific CI system, a specific file location, a specific key name format — none of which were confirmed. The user's response: "you saying 'eat a banana' — not 'open the banana, go to store, go to aisle 1, go 10 steps, reach forward, grab banana, walk to cash register, put hand in pocket for money, put money into register, they give receipt, say thanks, grab banana top, pull hard, peel 3 sides, put in mouth, close mouth, swallow.' That is how you eat a banana, not 'eat a banana.'"

**The Rule:** Every answer, instruction, or direction must be peeled to the stem. Zero assumptions. Zero gaps. Every step explicit to the point where a person who has never touched a computer could follow it without any prior knowledge.

### What a Non-Explicit Instruction Looks Like (WRONG)

> "Put your Tigris keys into GitHub Actions secrets so the CI workflow can publish."

What's wrong:
- Assumes GitHub is the user's git host (never confirmed)
- Assumes GitHub Actions is their CI system (never confirmed)
- Does not name which file to open
- Does not name which environment variable names to use
- Does not state which exact values map to which keys
- Does not explain what "secrets" UI looks like or where to find it

### What a Banana-Level Instruction Looks Like (RIGHT)

**BEFORE giving any instruction involving credentials, CI, registries, or deployment:**
State the exact platform you are assuming or ask:
> "Before I give you the exact steps — what CI/CD system are you using? (e.g., Gitea Actions, Woodpecker, Drone, CircleCI, Jenkins, manual script...)"

**Then, once confirmed — for example if Gitea Actions:**
> 1. Open `path/to/your/repo/.gitea/workflows/publish.yml` (create this file if it doesn't exist)
> 2. In your Gitea web UI: go to Repository → Settings → Secrets → Add Secret
> 3. Add secret named `AWS_ACCESS_KEY_ID` → value: `<paste your Tigris access key here>`
> 4. Add secret named `AWS_SECRET_ACCESS_KEY` → value: `<paste your Tigris secret key here>`
> 5. Add secret named `AWS_ENDPOINT_URL_S3` → value: `https://t3.storage.dev`
> 6. Add secret named `AWS_REGION` → value: `auto`
> 7. In your workflow file, reference them as: `${{ secrets.AWS_ACCESS_KEY_ID }}`

Every step. Every file path. Every variable name. Every exact value. Every UI location.

### The Test

Before delivering any instruction, ask: "Could a person who has never used this system follow these steps without Googling anything?" If NO → it is not a banana-level instruction.

### Scope

This applies to ALL instructions and communication from the AI:
- Credential/key placement instructions
- Deployment steps
- CI/CD setup
- Package publishing
- Infrastructure configuration
- Any "do X to Y" instruction where X or Y contains an undefined term

The README protocol's explicit-nature requirement (every file, every purpose, every function signature, every dependency) applies equally to ALL AI communication.

### Platform Assumption Rule

**NEVER assume a platform without confirmation.** The following are platforms that must be confirmed before any instruction references them:
- Git host: GitHub, GitLab, Gitea, Bitbucket, self-hosted
- CI/CD: GitHub Actions, Gitea Actions, CircleCI, Jenkins, Woodpecker, Drone, manual
- npm registry: npmjs.com, GitHub Packages, Gitea Packages, Verdaccio, self-hosted
- Hosting: Vercel, Netlify, Fly.io, Railway, self-hosted VPS, Cloudflare Workers
- Cloud provider: AWS, GCP, Azure, Tigris, Cloudflare R2

If the user hasn't confirmed the platform, the first line of the instruction must be: "Before I continue, I need to know which [platform type] you are using — I don't want to assume and give you wrong file paths/key names."

### DO / DON'T

**DO:**
- State the exact platform assumption before any step-by-step instruction
- Name every file path in full (no "the config file", always `/path/to/exact/file.yml`)
- Name every environment variable exactly as it will appear in the file
- Name every UI element exactly ("Repository → Settings → Secrets → New Secret button")
- State expected output after each command
- Ask one confirmation question if platform is unknown before proceeding

**DON'T:**
- Say "put it in CI" without naming which CI system and which file
- Say "add it to your config" without naming which file and which exact key
- Assume GitHub, GitHub Actions, Vercel, or any specific platform without confirmation
- Use undefined terms like "the appropriate place", "your CI", "the config", "the registry"
- Treat vagueness as brevity — vagueness is incompleteness

### Banned Phrases

- "Put your keys in CI" — WHICH CI, WHICH FILE, WHICH KEY NAME?
- "Add it to your environment" — WHERE, HOW, WHAT NAME?
- "Configure your registry" — WHICH REGISTRY, WHICH FILE, WHICH COMMAND?
- "Set up the workflow" — WHICH WORKFLOW SYSTEM, WHICH FILE PATH, WHICH EXACT YAML?
- "Deploy to your hosting" — WHICH HOST, WHICH COMMAND, WHAT FILE?

<!-- END VERBATIM COPY: L082 -->

> **Applying L082 to a plan's implementation spec:** the deliverable here is code/records, not credential steps — but the standard is identical. Peel every unit of work to the stem: exact file path + CREATE/MODIFY (+ line/function name for MODIFY); the exact real shape (function signature, struct, record, schema, config — REAL, never "something like" / "the appropriate handler" / "wire it up"); the exact ordered steps; the exact inputs/outputs and where each comes from; the exact verification. An agent who has never seen the codebase FINISHES the implementation from this section with ZERO investigation and ZERO guessing. This holds for ANY tech (Rust, TypeScript, WASM slot, leaf crate, SQL, shell, DATA package, UI). The "banned phrases" above map directly: "add a function that does X", "wire up Y", "create the records for Z", "use the existing handler" are this section's `"put your keys in CI"`. Banana-level explicitness removes ambiguity — it does NOT mean hardcoding instances; the approach itself stays the generic/dumb/blind primitive (per the §L069 primitive).

> **Conditional refinement — EEAF / workflow / trigger DATA (include this part ONLY when the thing being built can use them; most *feature* packages can, raw slot/engine/leaf-crate/UI-only work usually cannot):** when the package being built can use EEAF + workflow + triggers, it SHOULD — done in an **isolated, decoupled** way: the behavior lives as DATA in `things-to-store-and-run.json` / the log, NOT in source; the source names no other package; A↔B wiring is a DATA record, never an import (see CLAUDE.md § "Feature-Package Behavior Is DATA, Not Source"). When this applies, the banana-level spec for those units additionally includes the exact DATA an agent reuses verbatim: the workflow-action record skeleton; each step-kind shape (`read`/`ask`(slot)/`ask`(compute.process)/`write`/`loop`/`return`); the binding syntax `{"$kind":"binding","select":{from,key,path},"transform":[...]}`; the EEAF address grammar `attribute_fact|<subject_id>|<property_id>|<type_id>` (VERIFIED shape — see the canonical block below; NO `type:` prefix) + entity/entity_types/type_properties registration trio; the trigger set (`$bind` match_condition, `payload_template`, `dispatch_target`); the `bitfield-input-descriptor` shape — plus, per behavior, the exact addresses to admit, the exact ordered step list (which slot each `ask` calls + the binding for each input), the exact EEAF facts, the exact output addresses, and the L101 deletes for anything replaced.
> If the deliverable is NOT EEAF/workflow-based, this refinement is simply N/A — but the universal banana-level rule above still applies in full to whatever tech it IS.

<!-- ═══════════════════════════════════════════════════════════════════════════
     CANONICAL EEAF + WORKFLOW REFERENCE (VERIFIED FROM SOURCE — STOP HALLUCINATING)
     Every shape below was transcribed from the actual code on 2026-07-03, with the
     source file. Do NOT invent tables, columns, RDF triples, or grammar. If you need
     a shape not shown here, OPEN the cited file — never guess.
     ═══════════════════════════════════════════════════════════════════════════ -->

> ### CANONICAL EEAF DATA MODEL (verified from source — do NOT hallucinate)
>
> **EEAF is NOT subject/predicate/object RDF.** A relationship/edge is a **hypergraph + metagraph** (`participation` + `interaction_sets`/`interaction_set_members`), never a triple. There is no `subject`/`predicate`/`object` anywhere in EEAF. Inventing a `record-work-graph`, `entity-type-descriptor`, `generic-record-graph`, or a `{source_id,target_id,relation_role}` edge record is the #1 repeated violation (see `_shared/investigations/2026-07-03-eeaf-invention-audit.md` — 10+ packages did this; do not be the next). The canonical owners you dispatch to instead: **`packages/eeaf`** owns entities + facts; **`packages/relationship-graph`** (CS-255) owns edges via `package::relationship-graph::target::record-connection-action`.
>
> **The 8 core Knowledge-Graph tables (Tier 1)** — canonical source: `architect/.claude/tasks/decision_eeaf-vs-separate-tables/task-details/DECISION_eeaf-vs-separate-tables.md`:
>
> | Table | Role | Canonical fields (VERIFIED — source in the last column) |
> |---|---|---|
> | `entity` | Universal ID registry | `id` — *(EEAF-native, addressed via eeaf-addressing; source: `crates/eeaf-addressing/src/lib.rs` `EeafRow::Entity{id}`. NOT a relational `TableResource` in registry.rs — do not assume workspace/timestamp columns; if you need the relational-store shape, open the migration.)* |
> | `entity_types` | Multi-type connector (an entity IS-A type) | `entity_id`, `type_id` — `eeaf-addressing/src/lib.rs` `EeafRow::EntityType` |
> | `type_properties` | Schema blueprint (a type HAS-property) | `type_id`, `property_id` — `eeaf-addressing/src/lib.rs` `EeafRow::TypeProperty` |
> | `attribute_fact` | Clustered fact store (subject's value for a property) | `subject_id`, `property_id`, `type_id`, `value_json` — `eeaf-addressing/src/lib.rs` `EeafRow::AttributeFact` |
> | `participation` | **Hypergraph connector** (who participates in an interaction) | `id`, `interaction_id`, `participant_id`, `role_id`, `counterpart_id`, `partition_key`, `created_at`, `updated_at` — `crates/registry/src/core/registry.rs` TableResource |
> | `interaction_sets` | **Metagraph set** primitive (a set of interactions) | `id`, `members_hash`, `partition_key`, `created_at`, `updated_at` — `registry.rs` TableResource |
> | `interaction_set_members` | **Metagraph membership** | `set_id` (id_col), `member_id`, `ordinal`, `partition_key`, `created_at`, `updated_at` — `registry.rs` TableResource |
> | (`interactions` / `interaction_participants`) | interaction rows + their participants | present as SQL resources in `registry.rs` (open the file for exact columns) |
>
> **Attribution note (anti-hallucination):** the top 4 rows are EEAF-NATIVE — their authoritative shape is the `EeafRow` field set in `eeaf-addressing` (what you WRITE), verified. The bottom 3 are relational `TableResource`s with the exact columns shown, verified from `registry.rs`. Do NOT merge the two or invent columns for the top 4.
>
> **THE LIVE AUTHORING GRAMMAR** — what an agent actually WRITES today. Canonical source: `bitfield-packages/crates/eeaf-addressing/src/lib.rs` (`pub enum EeafRow` / `EeafAddress`). The live `packages/eeaf` WASM handler accepts EXACTLY these **4 row families** (`handler.rs:773` → `Some("entity" | "entity_types" | "type_properties" | "attribute_fact")`); it discriminates by payload SHAPE (L090), never by a name field. Everything — workflows, chat, marketplace, coach progress, relationships-as-facts — is an entity-with-type + attribute_facts:
>
> | Row family | Fields | Canonical address string (`entity\|…` pipe-joined, NFC+escaped) | Canonical payload JSON (what you write) |
> |---|---|---|---|
> | Entity | `id` | `entity\|<id>` | `{"table":"entity","id":"<id>"}` |
> | EntityType | `entity_id, type_id` | `entity_types\|<entity_id>\|<type_id>` | `{"table":"entity_types","entity_id":"<e>","type_id":"<t>"}` |
> | TypeProperty | `type_id, property_id` | `type_properties\|<type_id>\|<property_id>` | `{"table":"type_properties","type_id":"<t>","property_id":"<p>"}` |
> | AttributeFact | `subject_id, property_id, type_id, value_json?` | `attribute_fact\|<subject_id>\|<property_id>\|<type_id>` | `{"table":"attribute_fact","subject_id":"<s>","property_id":"<p>","type_id":"<t>","value_json":"<json-or-null>"}` |
>
> **Non-negotiable EEAF facts:** (1) the AttributeFact address is `attribute_fact\|<subject_id>\|<property_id>\|<type_id>` — **three pipe-separated fields, NO `type:` prefix, NO 4th value segment** (the value lives in the payload's `value_json`, not the address). (2) `value_json` is a STRING holding JSON (or null), NFC-normalized. (3) The record address = `FactAddress::from_digest(ADDR_ALGO_IDENTITY, canonical_address_string)` — you don't pick the address, the canonical string determines it. (4) To register a typed entity you write the **trio**: `Entity{id}` + `EntityType{entity_id:id, type_id}` + (per type) `TypeProperty{type_id, property_id}`, then `AttributeFact` rows for values. (5) Vectors: raw vector → an `attribute_fact` `value_json` array; the index is a separate Wasm `plugin` (the `vector_embeddings` table is OBSOLETE — do not use).
>
> ### CANONICAL WORKFLOW / ACTION DATA MODEL (verified from source)
>
> The **workflow slot** owns action execution (`packages/workflow/source/src/`, Rust; definition query in `slot_work/definition_query.rs`). An action is a DATA record (verified verbatim from `packages/account-contact-points/things-to-store-and-run.json`), never source:
>
> ```json
> { "kind": "action",
>   "id": "action:<name>",
>   "partition_key": "runtime-partition",
>   "name": "<name>",
>   "description": "<what+why>",
>   "input_schema": { "type": "object", "properties": { ... }, "required": [ ... ] },
>   "steps": [ { "id": "<step_id>", "kind": "<step-kind>", "join": "any"|"all", "join_config": null, "config": { ... } } ] }
> ```
>
> - **Step kinds** (`kind`): `read` | `ask` (dispatch another slot — e.g. `slot::workflow`, `package::ai-records-producer::action:run-ai-records-production`, or a `compute.process` OS binary) | `write` | `loop` | `return`. A `write` step's `config.items[]` = `{ "address": <binding|string>, "path": ["current-item","published-record"], "payload": { "kind": "<record-kind>", ...fields } }`. Steps reference each other's output via a binding `from:"steps"`.
> - **Binding syntax** (the ONLY way a step reads a value — verbatim shape):
>   ```json
>   { "$kind": "binding",
>     "select": { "from": "input" | "steps" | "ambient", "path": "<field-or-dotted-path>", "key": "<optional>" },
>     "transform": [ { "op": "op:core.concat", "args": { "values": [ "literal-prefix::", { "$kind":"binding", "select":{...} } ] } } ] }
>   ```
>   `transform` is an ordered op list (e.g. `op:core.concat`); the op set is fixed leaf ops (concat/map/first/last/if_null/lookup/find_by/json_parse/stringify/decode/find_where/filter_where/sort_by/take) — there is **no** path-nav/field-stamp transform, so stamp values via `write`→re-read, not a transform.
> - **Triggers** (react to a log delta) are a SEPARATE record family: a trigger-rule needs the 3-segment path `["current-item","published-record","trigger-rule"]` to be LOADED by the engine, matches with `$bind` `match_condition`s, and fires a `dispatch_target` with a `payload_template`. Change-projection shape differs by write type (published-record delta vs signed event) — see `[[reference_trigger_rule_change_projection_shapes_event_vs_record]]`.
> - **Live write path:** live data changes go through `engine.operation.write-batch` (with basis proof), NOT by editing folder files after log ownership (L121). The action/trigger records are admitted via the package's `things-to-store-and-run.json` → admission, then dispatched by address.
>
> **If you need a shape not in this block, OPEN the cited source file. Never guess an EEAF table, column, address grammar, or step shape.**

{Provide real shapes + real verbatim names/addresses/signatures. No prose theory, no "something like". The test: hand this section to an agent who has never seen the codebase — can it finish the implementation without opening anything else to figure out a shape? If no, it is not banana-level yet.}

---

## {N}. Reference-Grounded Screen Contract (MANDATORY when the plan includes ANY UI work)

> **Conditional, like the EEAF/workflow refinement: include this ONLY if the plan produces or changes UI. If the plan has zero UI deliverables, state "Not applicable — no UI work in scope" and skip. If it has ANY UI work, this section is NON-NEGOTIABLE — UI implementation is illegal without it (see `.claude/rules/1000x-package-ui-reference-lock.md` + `.ai-orchestra/reference/rules/1000x-package-ui-reference-lock-full.md`). "Make it pretty / clean / modern" without opened references is a hard rejection. UI work must NOT start from taste adjectives, generic component polish, or the current weak screen — it starts from references.**

When UI is in scope, the plan MUST contain (or link to, in this same plan folder) a **`reference-grounded-screen-contract.md`** that names:

- **Live package truth:** the live package set, live package root, and `things-to-store-and-run.json` the screen renders.
- **Package job:** what the human is trying to accomplish, in plain language (their words, not internal vocab).
- **Capability inventory:** the real backend/log/workflow/sync/service capabilities the screen must expose.
- **Reference inventory (REQUIRED — name exact screens, not vibes):** the EXACT reference screens opened, with source. **You MUST actually open references** via the **Mobbin MCP** (`mcp__mobbin__search_screens` / `search_flows` / `search_sections`) and/or the Refero skill, the local reference corpus, Playwright/browser capture, or Firecrawl. The plan must contain the concrete "look up THIS screen / THIS company" detail — e.g. "Mobbin: search `<app> <screen>` (ios/web), cite each screen's `mobbin_url`" — so an agent reproduces the exact reference set, not a guess. Vibe references ("Apple/Raycast/Amie vibes") with no named screen = hard rejection.
- **Screen anatomy (derived from the references):** layout structure, hierarchy, density, typography, surface model, iconography, motion, and per-state behavior — extracted from the opened screens, not invented.
- **Translation boundary:** how backend capabilities become human-visible controls/feedback; the internal/runtime vocabulary that must NOT leak into product UI (L114/L118).
- **Shared primitive inventory:** the `ui`, `screen-look`, and screen-arrangement primitives to reuse; any missing primitive is elevated to the shared UI package, never duplicated inside one package.
- **Render-state matrix:** empty, sparse, dense, loading, error, offline, mobile, desktop.
- **Generic / Data-Driven Gate (L063/L090):** confirm fields are DATA rows (shared `record-board`/metric rows, not hand-rolled per-field), every status/category is DATA-driven (decoder emits a raw key → DATA overrides map to {label, tone}; no closed TS union, no `if (status===)`), and no package/domain vocabulary in panel code.
- **Visual proof path:** the screenshot / Playwright / in-app browser verification done AFTER implementation. Compile/tests alone do NOT close a UI task.

{If UI is in scope and this section (or the linked contract md) is missing any of the above, the plan is NON-CONFORMING and UI tasks MUST NOT be executed.}

---

## {N}. Task Breakdown (Waves)

### Wave 1: Independent (Can Run in Parallel)

| Task | Name | What | Depends On |
|---|---|---|---|
| {ID} | {name} | {one-line description} | None |
| {ID} | {name} | {one-line description} | None |

### Wave 2: Depends on Wave 1

| Task | Name | What | Depends On |
|---|---|---|---|
| {ID} | {name} | {one-line description} | {Wave 1 task IDs} |

### Wave 3: Depends on Waves 1+2

| Task | Name | What | Depends On |
|---|---|---|---|
| {ID} | {name} | {one-line description} | {task IDs} |

{Continue waves as needed}

### Critical Paths

```
{ASCII diagram showing dependency chains}
Wave 1:  [{ID}] ──┐
         [{ID}] ──┤
                   ├──→ Wave 2: [{ID}] ──→ Wave 3: [{ID}]
                   │             [{ID}] ──→          [{ID}]
                   └──→ Wave 4: [{ID}]
```

---

{INDIVIDUAL TASK SECTIONS — one per task, numbered sequentially}

{Each task section MUST be investigation-complete (L053). Agents execute, they don't investigate.
If an agent executes this spec perfectly, the outcome MUST match the user's intent.
Zero "TBD", zero open questions, zero "investigate and determine."}

### What
{1-2 sentences — the deliverable, not the activity}

### Why (L055 link)
{One sentence connecting this task to the L055 causal chain — which level of the root cause does this task address?}

### Files to create/modify
| File | Action | What Changes |
|---|---|---|
| `{exact/file/path.ext}` | CREATE / MODIFY | {what is added or changed — with line numbers for MODIFY} |

{MODIFY entries MUST include line numbers or struct/function names. "Modify utils.ts" is not a spec.}

### Key implementation detail
{The non-obvious architectural decision this task embodies. What would a naive agent get wrong without this guidance? If nothing is non-obvious, state "Straightforward — no non-obvious decisions."}

### Test contract (MANDATORY — tests are NOT optional, NOT "future work")

Every task that adds or modifies code MUST specify tests. "Write tests" is not a spec — the EXACT test types, what they verify, and the execution command are required.

| Test Type | What It Verifies | File | Run Command |
|---|---|---|---|
| **Unit** | {each new function/struct in isolation} | `{path/to/test.rs}` | `cargo test -p {crate} {test_name}` |
| **Integration** | {cross-module wiring — does A connect to B?} | `{path}` | `{command}` |
| **Golden** | {bit-for-bit output — given input X, output is EXACTLY Y} | `{path}` | `{command}` |
| **Adversarial** | {hostile compositions — L069 combinatorial verification} | `{path}` | `{command}` |
| **Conformance** | {contract compliance — does output match the schema?} | `{path}` | `{command}` |

{Remove rows for test types genuinely not applicable. But "not applicable" means "this task adds zero code" — if code was added, unit tests are NEVER not applicable.}

**Execution requirement:** The agent MUST run every test command listed above and verify green BEFORE reporting the task as complete. Writing tests without running them = incomplete work. A test file that doesn't compile = no test.

### Observability contract (MANDATORY — invisible code is unverifiable code)

Every new code path MUST emit structured logs so that a human running the system can verify the plan's architecture is actually executing — not just compiling.

| Code Path | Log Statement | What It Proves |
|---|---|---|
| `{function/module}` | `[{module}] {what happened}` | {that this code path was reached and executed} |
| `{function/module}` | `[{module}] {what happened}` | {that this specific operation completed} |

{The plan author decides WHERE logs go. The agent does not get to decide "this doesn't need logging." Every new code path gets a log. Period. Code that "works but you can't tell" is indistinguishable from code that doesn't work.}

### Adjacent work (MANDATORY — gaps are NOT footnotes, they are solved problems with addresses)

{Every capability this task does NOT complete that a reader might expect it to. Each item MUST have: (a) the correct L029/L076-compliant solution, and (b) the EXACT location in THIS plan where it gets done — task ID, wave, and what the fix is. "Known gap" without a solution is "Not In Scope" wearing a disguise. "Known gap with a task ID but no solution" is still deferral. The solution is stated HERE, the implementation happens THERE.}

| Adjacent Capability | Correct Solution (L029/L076) | Implemented In (this plan) |
|---|---|---|
| {what this task doesn't do} | {the exact architectural fix — not "TBD" or "will be addressed"} | Task {ID} in Wave {N}: {1-sentence summary of what that task does} |
| {capability} | {solution} | Task {ID}: {summary} |

{If there are ZERO adjacent capabilities — this task is fully self-contained — state: "**Self-contained** — no adjacent work. This task's scope covers everything a reader would expect."}

{If an item has no task ID anywhere in this plan → it is an L029 violation. Either create the task NOW or expand this task's scope to include it. "We'll figure it out later" is banned.}

{If there are no gaps, state: "No gaps — this task is self-contained and complete." Do NOT leave this section empty.}

### Acceptance criteria
{Numbered list of verifiable criteria — each must be testable by grep, compilation, test run, or visual inspection}
1. {criterion — HOW to verify in parentheses}
2. {criterion — HOW to verify}

### Estimated scope
{One of: SMALL (1-3 files, <100 lines), MEDIUM (3-8 files, 100-500 lines), LARGE (8+ files, 500+ lines)}

---

## {N}. Dependency Graph

{ASCII diagram or table showing all task dependencies}

---

## {N}. 1000x Compliance Trace (L072)

| Check | Status | Evidence |
|---|---|---|
| **L055 (Deepest Root)** | PASS/FAIL | {which section, what the chain is} |
| **L063 (Category)** | PASS/FAIL | {category name, how many instances eliminated} |
| **L069 (Primitive)** | PASS/FAIL | {designed N, got M emergent} |
| **L029 (No Temporary)** | PASS/FAIL | {evidence of no "for now" solutions} |
| **L048 (Always 1000x)** | PASS/FAIL | {evidence} |
| **L076 (Build Now)** | PASS/FAIL | {evidence primitive is being built immediately} |
| **L077 (No Intermediate)** | PASS/FAIL | {reference to L077 section} |
| **L078 (Industry Floor)** | PASS/FAIL | {reference to L078 section} |
| **L079 (Constraints)** | PASS/FAIL | {constraint count} |
| **L080 (Generators)** | PASS/FAIL | {how many regions survive} |
| **L081 (Push)** | PASS/FAIL | {reference to L081 section} |
| **L082 (Explicit)** | PASS/PARTIAL/FAIL | {spec explicitness status} |
| **L083 (Defaults)** | PASS/FAIL | {evidence defaults are maximally capable} |
| **Physics vs Society** | PASS/FAIL | {evidence of no Society in engine} |
| **SSOT** | PASS/FAIL | {canonical source identified} |
| **P1-P7** | PASS/FAIL | {reference to Performance Contract section} |

---

## {N}. Performance Contract (P1-P7)

### The 5 Performance Questions

**1. What is my change unit?**
→ {answer}

**2. How does change information flow?**
```
{data flow with arrows showing every stage}
```
Every arrow carries typed change description. No "refresh everything."

**3. What is my data layout?**
→ {data structures and why they're identity-preserving}

**4. What derived state exists?**
→ {list every computed value; each needs incremental maintenance}

**5. Where are my system boundaries?**
→ {each boundary with Full/Delta/Noop protocol}

### P1-P7 Mapping

| Primitive | How This Plan Satisfies It |
|---|---|
| **P1: Structural Sharing** | {how} |
| **P2: Incremental Derived State** | {how} |
| **P3: Flat Side-Maps** | {how} |
| **P4: Typed Flat Indexes** | {how} |
| **P5: Delta Publication** | {how} |
| **P6: Change Propagation** | {how} |
| **P7: Static Analysis** | {how} |

---

## {N}. L077 Analysis: Skip Intermediate

| Intermediate Mechanism | Why It's Wrong | Final Mechanism |
|---|---|---|
| "{tempting shortcut 1}" | {why it creates rework} | {correct approach from day one} |
| "{tempting shortcut 2}" | {why it creates rework} | {correct approach} |
| ... | ... | ... |

---

## {N}. L078 Analysis: Industry Standard Is The Floor

### What the industry does:
{1-3 bullet points describing the standard approach}

### What the best implementations do:
{1-3 bullet points describing what top teams do beyond baseline}

### What ALL implementations still get wrong:
{numbered list of gaps — this is the design space}

### The 1000x design (structurally superior):
{how this plan goes beyond every existing implementation}

---

## {N}. Risk Registry (FMEA)

| # | Risk | S | P | D | RPN | Priority | Mitigation |
|---|---|---|---|---|---|---|---|
| R1 | {risk description} | {1-10} | {1-10} | {1-10} | {S×P×D} | {P0/P1/P2/P3} | {how it's mitigated} |
| R2 | ... | ... | ... | ... | ... | ... | ... |

**RPN thresholds:** P0 (>300, must fix before launch), P1 (150-300, must fix before first user), P2 (50-149, next sprint), P3 (<50, accept or defer).

---

## {N}. Acceptance Criteria

After ALL tasks are complete:

1. {Verifiable criterion — something you can test}
2. {Verifiable criterion}
3. {Verifiable criterion}
...

---

## {N}. What Is NOT In Scope (Already Correct Architecture)

These items are NOT deferred. They are architecturally correct as-is. No work needed.

| Item | Why It's Already Correct |
|---|---|
| {item 1} | {why it's already correct — NOT "future work" or "deferred", but genuinely correct as-is} |
| {item 2} | {why it's already correct} |
| ... | ... |

---

## {N}. Becomes Possible After This Plan (Emergent Capabilities — Not Deferred Work)

These capabilities EMERGE from the architecture this plan builds. They require zero additional architecture — once the plan completes, these fall out for free. They are listed here to document the ceiling (L081), not to defer them.

| Emergent Capability | Why It's Free After This Plan |
|---|---|
| {capability 1} | {why it falls out structurally — zero additional code needed} |
| {capability 2} | {why it's free} |
| ... | ... |

---

## {N}. Audit Trail

> **NON-NORMATIVE.** This section is historical record only. The normative spec is the sections above. If any language here conflicts with the live spec, the live spec wins. Implementors should NEVER reference this section for implementation details.

### Round {N} — YYYY-MM-DD

**Auditors:** {who — model names, agent types, count}
**Findings:** {N} findings, all integrated.

| # | Finding | Fix Applied |
|---|---------|-------------|
| 1 | {what was found} | {what was changed} |
| 2 | ... | ... |

**Round {N} result:** {N} gaps found and integrated. Plan promoted to {new status}.

---

## {N}. Ceiling You Haven't Hit Yet (L081)

Documented in the "Becomes Possible After This Plan" section above. That section IS the L081 ceiling proof — emergent capabilities that fall out for free from the generative primitive, proving L069.

---

## Template Conformance Checklist

> **Run this checklist before declaring ANY plan document complete. Every box must be checked.**

```
STRUCTURAL CONFORMANCE (plan-file-template.md v2.0):
- [ ] Structural Contract block present after metadata
- [ ] Template Version in metadata header
- [ ] Sections 1-6 ALL present (Executive Summary, L055, L063, L069, Constraint Stack, Audit)
- [ ] At least 1 architecture section (§7+)
- [ ] Task Breakdown with Waves table present
- [ ] Every individual task has ALL 9 subsections (What, Why, Files, Key Detail, Test Contract, Observability Contract, Adjacent Work, Acceptance, Scope)
- [ ] Every MODIFY entry in task Files table has line numbers or struct/function names
- [ ] Zero "TBD" or "investigate" language in any task section (L053)
- [ ] Dependency Graph present
- [ ] 1000x Compliance Trace present with all 15 checks
- [ ] Performance Contract present with 5 questions + P1-P7 mapping
- [ ] L077 Analysis present
- [ ] L078 Analysis present with 4 subsections
- [ ] Risk Registry present with RPN scores
- [ ] Acceptance Criteria present
- [ ] What Is NOT In Scope (Already Correct Architecture) present — items are NOT deferred, they are genuinely correct as-is
- [ ] Becomes Possible After This Plan (Emergent Capabilities) present — L081 ceiling proof, NOT deferred work
- [ ] Audit Trail present
- [ ] Ceiling You Haven't Hit Yet present (references Emergent Capabilities section)

CONTENT QUALITY:
- [ ] L055 chain reaches Physics bedrock (not just "code doesn't exist")
- [ ] L063 category eliminates 3+ instances (not a single fix)
- [ ] L069 primitive produces emergent capabilities (not just the designed ones)
- [ ] Constraint stack collapses to 1-3 surviving regions
- [ ] Every task acceptance criterion specifies HOW to verify
- [ ] Every claim has evidence (file path, URL, or compilation output)
- [ ] Zero "for now" / "temporary" / "pragmatic" language (L029)

INLINE SUPERSESSION INTEGRITY:
- [ ] Every major architectural decision section (###) ends with a Supersession Clause
- [ ] Any decision reached via Evaporating Cloud has the full reasoning inline (original conflict, assumption, Physics vs Society test, dissolving question) — NOT just in the Audit Trail
- [ ] Any section that supersedes a prior approach uses the Inline Supersession Pattern: old content kept verbatim, supersession block immediately after, link to new section, new section links back
- [ ] Zero cases of "see §N for the updated approach" without an inline supersession marker at the original
- [ ] Zero deleted prior decisions — all superseded content is present with inline markers
- [ ] Every superseded section has the full Evaporating Cloud block showing WHY it was superseded, not just THAT it was superseded
- [ ] The Supersession Clause on new decisions explicitly states it can itself be superseded — no decision is marked as permanent

COMPLETION INTEGRITY (prevents "demolition with a promise"):
- [ ] Every task with code changes has a Test Contract table with specific test types, files, and run commands
- [ ] Every task has an Observability Contract — every new code path has a log statement specified
- [ ] Every task has an Adjacent Work section — either adjacent capabilities with solutions + task IDs, or "Self-contained"
- [ ] Test Contract specifies the execution command — not just "write tests" but "run them and verify green"
- [ ] No test type is marked "not applicable" for a task that adds code
- [ ] Adjacent work items ALL have: (a) the correct L029/L076 solution stated, AND (b) a task ID in THIS plan — no orphan gaps, no solution-less deferrals

BANANA-LEVEL IMPLEMENTATION SPEC (L053/L082 — EVERY plan, tech-agnostic):
- [ ] "Banana-Level Implementation Spec" section present
- [ ] For EVERY unit of work: exact file path + CREATE/MODIFY (+ line/function for MODIFY), exact real shape (signature/struct/record/schema/config — never "something like"), exact ordered steps, exact inputs/outputs + their source, exact verification
- [ ] An agent who has never seen the codebase could FINISH the implementation from this section alone — zero "investigate the shape", zero guessing
- [ ] Banana-level explicitness removes ambiguity WITHOUT hardcoding instances — the approach is still the generic/dumb/blind primitive (matches the §L069 primitive)
- [ ] CONDITIONAL (only if the package uses EEAF/workflow/triggers): grammar block present (workflow-action skeleton, step-kind shapes, binding syntax, EEAF address grammar, trigger set, input descriptor); every new action has exact address + ordered step list + slot per `ask` + input bindings; every new EEAF fact has exact `attribute_fact|subject|property|type:` + registration trio; storage-location law honored (DATA not source, no package names another); L101 deletes shown for replaced behavior. If not EEAF/workflow-based → mark this line N/A (the universal items above still apply)

UI REFERENCE GROUNDING (1000x-package-ui-reference-lock — only if the plan includes UI work):
- [ ] "Reference-Grounded Screen Contract" section present (or "Not applicable — no UI work in scope")
- [ ] Mobbin MCP (and/or Refero/local corpus/Playwright/Firecrawl) actually used — exact reference screens named with source (e.g. each `mobbin_url`); zero vibe-only references
- [ ] reference-grounded-screen-contract.md exists in the plan folder with: live package truth, package job, capability inventory, reference inventory, screen anatomy, translation boundary, shared primitive inventory, render-state matrix
- [ ] Generic/Data-Driven Gate passed (fields = DATA rows; status/category DATA-driven, no closed TS union / `if(status===)`; no domain vocab in panel code)
- [ ] Visual proof path specified (screenshot/Playwright/in-app browser AFTER implementation — compile/tests do not close a UI task)

NO GOD PACKAGE / EXISTING-PACKAGE REUSE (L093 — only if the plan adds/changes any package or capability):
- [ ] "Existing-Package Reuse & Anti-God-Package Inventory" section present (or "Not applicable — no new packages/capabilities")
- [ ] L093 exhaustive inventory done (`ls packages/` + grep) — capability→owning-package reuse table with exact envelope-address seams
- [ ] Every new package passes the deletion test (no existing generic package's composition already provides it) — packages checked against are listed
- [ ] Isolation statement per new package: owns ONE generic job, names no other package in source, hardcodes no other domain's logic (AI/calendar/scheduler/posting/credential/etc.), coordinates only via DATA+log+Envelope
- [ ] AI capabilities reuse the owned substrate by address (ai-providers/selected-agent/ai-agent-profile/ai-instruction-blocks/ai-records-producer/ai-work-control/ai-memory/ai-execution-history/agents-hub) — zero re-implemented model/provider/prompt/log logic
```
