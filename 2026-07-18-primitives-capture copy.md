# The Alignment Engine — Primitives Capture

*Run of Jibran's master-file methodology against the Alignment Engine. Universal rules applied (L055, L063, L069, Physics vs Society, self-describing data, adversarial combinatorial gauntlet, banana-level explicitness, emergent capabilities, state-what-is-true). His EEAF recipe chain, Envelope/Slot dispatch, Rust/WASM, and 1-trillion-ops/0-RAM mandate are deliberately out of scope as infrastructure, not law.*

*This is a capture document, not a build. Nothing here is instruction to write code. It locks the thinking so it survives before a single feature is built.*

---

## 1. Executive Summary

The request is not "build an app that runs Human Design, Gene Keys, astrology, and numerology." That is a list of named examples. Per L124, a feature list is evidence of a primitive, not a backlog.

There is exactly one generative primitive under all of it: **the Note** — a provenanced, typed observation about a Subject at a point in time. Every object in the system (a birth fact, a Human Design gate, a Life Path number, a Vision tag, an alignment score, a suggested practice, a population pattern) is a Note of some type. Every capability (profiling, translating, finding the throughline, measuring alignment, suggesting moves, tracking over time, mapping profiles to roles) is an operation that reads Notes and writes Notes.

Ten operations, one Note shape, and a hard line between the engine (Physics) and the systems/questions/taxonomies/copy (Society). Hold that line and the engine never learns the word "astrology." Add a system the world has never seen tomorrow, zero engine change.

## 2. The Problem (L055 Deepest Root)

Surface request: run four named esoteric systems and score a life against them.

- **Symptom:** four systems named today, more coming (Enneagram, Big Five, Kabbalah, Chinese five-element, your Greece workshop, a system you invent next year).
- **One level down:** each system is a different way of turning inputs into descriptors of a person. Building one module per system means a code change per system forever, and no two systems' outputs can be compared because each speaks its own vocabulary.
- **Deepest root:** the system was never the unit. The unit is *an observation about a person, tagged with where it came from.* When every system's output is the same shape, they blend, they can agree or disagree in a way you can actually show, and a fifth system is data, not code.

The failure mode to refuse: hardcoding "Human Design," "astrology," a fixed life-area list, or your current question set into the engine. That is Society vocabulary poured into Physics. It rots the moment the fifth system arrives.

## 3. The Category (L063)

The named examples are all configurations of one category:

> **Turn observations about a subject into an honest mirror, and measure the gap between who the subject is and how they are living, over time and across a population.**

Human Design, Gene Keys, astrology, numerology, your workshop, personality tests, hiring rubrics, brand archetypes: all are *lenses* inside this category. Self-discovery, relationship fit, hiring reflection, founder-idea fit, the meta-code research: all are *comparisons* inside this category. None is a new category. Each is a setting of the same machine.

## 4. The Generative Primitive (L069)

### The primitive

**The Note.** One provenanced, typed observation attached to a Subject at a time:

```
Note = {
  subject   : who or what this is about   (a person, a team, a company, a role, a brand, a product)
  facet     : which aspect                (a trait, a life area, a score, a suggestion, a pattern)
  value     : the observation itself       (plain, human, never system jargon in the stored value)
  source    : provenance                   (which lens + which signal produced it, or "person said so")
  time      : when it was observed
  confidence: how strong the signal is
}
```

Everything in the product is either a Note of a particular type or an operation over Notes. There are ten operations, and the set is closed: every operation consumes Notes and produces Notes.

1. **Ingest** — external input (birth data, an upload, a transcript) becomes raw Signal-Notes.
2. **Derive (Lens)** — reads Notes, writes interpretation-Notes. The engine invokes a lens it has never seen; the lens is data. This is where a system runs, and the engine stays blind to which one.
3. **Elicit (Prompt)** — asks a human a question, writes their answer as a Signal-Note. Which question to ask can read the person's existing Notes (adaptive by profile).
4. **Converge** — reads many Notes about one Subject, writes throughline-Notes where independent lenses point at the same thing, and disagreement-Notes where they do not.
5. **Compare (Fit / Gap)** — reads two Note-sets, writes score-Notes. Self vs life, person vs role, person vs person, now vs potential: one operation, different subjects.
6. **Recommend** — reads gap-Notes, writes suggestion-Notes (a practice, a move, a shift).
7. **Snapshot** — freezes a Subject's Notes at a time; the diff between two snapshots is a set of change-Notes.
8. **Aggregate (Pattern)** — reads Notes across many Subjects, writes population pattern-Notes. This is the entire meta-code research engine.
9. **Render (Mirror)** — reads Notes, writes a View (a blueprint, a report, a scorecard, a dashboard). The View is the only thing that leaves the Note-world.
10. **Gate (Consent)** — every read and every derive is checked against the Subject's consent-Notes before it runs.

### The L069 closure test

The test that proves the primitive is complete: `compose(any_op, any_op)` must produce valid behavior with no special case and no "if this system, then that handler" branch.

It passes by construction, because every operation's input and output are Notes. The output of any operation is legal input to any other:

- `Derive(Elicit(...))` — ask a question, then interpret the answer through a lens.
- `Converge(Derive over many lenses)` — blend systems, surface the throughline.
- `Compare(Converge(self), Converge(role))` — hiring reflection built from throughlines.
- `Recommend(Compare(Snapshot(now), Snapshot(then)))` — suggest a move based on drift.
- `Aggregate(Compare across a cohort)` — the meta-code map.
- `Render(anything)` — mirror any Note-set back to a human.

No composition needs a new code path. That is the definition of the primitive being LEGO, not clay.

### Emergent capabilities (not designed for, free from the same architecture)

Each is a configuration of Subject + which Compare + which Render, with zero new engine code:

- Couples and relationship compatibility (Compare person to person).
- Team composition and chemistry (Aggregate over member Notes).
- Founder-to-idea fit (Compare founder Notes to an idea profiled as a Subject).
- Longitudinal fulfillment tracking (Snapshot diff over time).
- Hiring as a reflection tool, never an automated screen (Compare, gated, rendered as a conversation aid).
- Cohort benchmarking and the profile-to-role map (Aggregate).
- Personal Brand Builder and Product Lab crossover (a brand or product is just another Subject).

## 5. Physics vs Society (the line you never cross)

| Physics (the engine, never changes) | Society (data, packs, recipes, copy) |
|---|---|
| How a Note is stored and traced to its source | Human Design, Gene Keys, astrology, numerology, your Greece workshop, any future system |
| How Derive invokes a lens | What a specific lens computes and what facets it emits |
| How Converge finds agreement across lenses | Which lenses you chose to run |
| How Compare scores two Note-sets | What "aligned" means for a given rubric |
| How Elicit sequences questions | Your actual question sets |
| How Aggregate computes patterns | Which profiles map to which roles |
| How Render projects Notes into a View | The one-page blueprint layout, the hiring scorecard, the voice of the copy |
| How Gate checks consent | A given person's consent choices |

**The delete-the-default test:** remove Human Design, astrology, Gene Keys, and numerology entirely. The engine still runs. A user uploads a system the world has never seen, and it blends with the others with zero engine change, because its output is Notes tagged to its own source. Your Greece "Finding Your Purpose" workshop is not a feature; it is one lens pack plus one question set plus one render recipe.

If anyone ever writes `if system == "astrology"` in the engine, that is a Society leak into Physics. Undo it. Fix the pack, never the engine.

## 6. Constraint Stack (L079 filters / L080 generators)

### Filter constraints (what the design must survive; the noes)

- The engine must never name a system, a life-area list, or a question in its own code.
- Every Note must trace to its source; nothing is presented that cannot be shown component by component (state what is true).
- Convergence must show its parts, including disagreement. When two lenses conflict, surface it and ask the person, never paper over it.
- No cross-person read runs before consent is checked.
- No predictive or fortune claim. The honest claim is a wellbeing claim: the mirror helps people feel understood and build lives that are more aligned over time, measured by their own reported alignment.

### Generator constraints (what forces the good design; the yeses)

- One Note shape for every system, so all systems blend and compare.
- Every operation is Note-in, Note-out, so the operation set is closed and composable.
- Lenses are data. Taxonomies are data. Questions are data. Interpretation copy is data. Render layouts are data.

### The region that survives the stack

Only one architecture satisfies every filter and every generator at once: a **Note-graph engine with ten closed operations, plus pluggable lens / question / taxonomy / render packs, plus consent gating.** Everything esoteric, everything branded, everything you love today lives in the packs. The engine is small and boring on purpose.

## 7. Adversarial Combinatorial Gauntlet

Hostile compositions, and how the primitive absorbs each as an emergent property with no new code path:

- **Self-reference:** a person profiled as their own ideal role, to test self-fit. `Compare(self, self-ideal)`. Handled.
- **Infinite nesting:** a person is a Subject; a team is a Subject made of people; a company is a Subject made of teams. `Aggregate` over child Subjects writes parent Notes. Handled at any depth.
- **Forking and merging:** two lenses disagree. `Converge` writes a disagreement-Note, `Elicit` asks the person, their answer is a new Signal-Note that re-derives. The conflict becomes signal, not a crash.
- **Deletion and resurrection:** a person retracts consent. `Gate` blocks every read. They restore it. Reads resume. Notes are append-only with retraction; nothing is hardcoded to a permission state.
- **Duplication:** the same person before and after a life event is two snapshot sets. `Compare` across them shows the shift.
- **Cross-referencing:** hiring is `Compare(candidate, role)` where the role is itself a Subject profiled by the same lenses. No hiring-specific engine.
- **Zero-config vs power vs adversarial user, at once:** zero-config gets default packs (default lenses and taxonomy, both data). A power user uploads their own packs. An adversarial user uploads a garbage lens. Because that lens can only ever write Notes tagged to its own source, it cannot corrupt other lenses' Notes or the engine. Provenance contains the blast radius.
- **A brand or product as the Subject:** same Note shape, same operations. The Personal Brand Builder and Product Lab fall out for free.

Closure holds under every hostile combination. The primitive is complete.

## 8. The Meta-Code Ambition, Stated Honestly

"Is there a meta-code to our individual meta-codes" is computable: `Aggregate` over pattern-Notes across the whole consented corpus, looking for structure in how profile-types map to roles, outcomes, and self-reported fulfillment.

State what is true: the engine makes the question *answerable*, running only on anonymized aggregates with consent. Whether a real, stable meta-pattern exists is an empirical result the data will show or fail to show. It is not a promise the product gets to make in advance. That honesty is the differentiator, per the brief.

## 9. What Is NOT In Scope (Already Correct)

- No per-system modules. Systems are packs.
- No hardcoded life-area taxonomy. The Vision list from Greece is one taxonomy among many, stored as data.
- No hardcoded question set. Your personal questions are an Elicit pack.
- No predictive or deterministic claims.
- No automated hiring decision. Hiring is a gated reflection Render, never a screen.
- Dropped as Jibran-infra, not universal: EEAF recipe chain, Envelope/Slot dispatch, Rust/WASM, the 1-trillion-ops / 0-RAM performance mandate.

## 10. Becomes Possible After This Is Locked (Not Deferred Work)

With the primitive captured, the following are configurations, not builds: adding any new system, adding your workshop as a lens, the Personal Brand Builder, the Founder Accelerator diagnostic, couples and team fit, longitudinal tracking, and the profile-to-role research map. One request, one primitive, thousands of latent features, none of them hand-built.

## 11. The Banana-Level Contract (tech-agnostic, so no one can vibe-code around it)

Any future builder must obey these, in plain language, with no interpretation room:

1. There is one stored shape, the Note, with the six fields above. Nothing is stored that is not a Note.
2. There are exactly ten operations. Each takes Notes and returns Notes. No operation may branch on the name of a system.
3. A lens is a pack: it declares what signals it needs and what facets it emits, and it returns Notes tagged to itself. The engine loads it without knowing what it is.
4. A taxonomy (life areas), a question set, an interpretation voice, and a render layout are each packs, stored as data, swappable without touching the engine.
5. Every Note carries its source. The mirror may never show a conclusion it cannot decompose into the source Notes that produced it.
6. Consent is a Note. Every read and derive checks it first.
7. Delete every default pack and the engine must still run. That is the acceptance test for Physics-vs-Society compliance.

---

*Prepared for Caroline Grace, Product & Prosper. 2026-07-18. Method: Jibran master files, universal rules only.*
