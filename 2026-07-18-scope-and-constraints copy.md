# Alignment Engine — Scope, First Principles, and the Gauntlet

Working name: the Alignment Engine (a.k.a. the Blueprint, the Mirror, the Meta-Code project).
Status: pre-brief, pre-research. Nothing is being built. This doc locks the box before research (Jibran L078 Phase 0 + adversarial gauntlet).
Owner: Caroline Grace. Date: 2026-07-18.

---

## 1. Scope

### What it is
A tool that takes a person, reads them through one or more interpretive systems (Human Design, Gene Keys, astrology to start), and mirrors back a "blueprint" plus where their actual life is and is not aligned to it. Over time it tracks the gap and suggests how to close it. Across many people it looks for patterns in how profile-types map to roles and to fulfillment.

### What it is NOT
- Not a Human Design app, an astrology app, or a numerology app. Those are ingredients it runs, not what it is.
- Not a diagnosis or a verdict. It reflects; the person interprets.
- Not medical, psychological, or financial advice.
- Not a hiring filter that decides for you. It informs a human decision.

### Who it serves (same engine, different settings)
- You, for self-alignment.
- People in your life you want to mirror.
- Hiring and team fit.
- Personal Lab founders (feeds Phase 1 Alignment).
- Research: the anonymized aggregate that tests the "meta-code" question.

### The jobs it does
Profile a person. Ask them things. Measure alignment. Suggest a next move. Track change over time. Show it back as a mirror. Find patterns across many people.

---

## 2. First principles (the axioms we will not violate)

1. **No system is truth.** A Human Design type or a Life Path number is one lens's opinion, not a fact about the person. Every output is "the lens says," never "you are."
2. **Everything is a sourced note.** Every trait we store remembers where it came from: which input, which system, which version. No unsourced claims.
3. **Systems are swappable content, never wiring.** The engine must run a system it has never seen. If adding numerology or your own Greece framework requires changing the engine, the design has failed.
4. **Alignment is a gap over time, not a score of worth.** We measure distance between someone's code and their lived life, and we watch it move. We never rank people.
5. **The person owns their data and their meaning.** They consent, they can revoke, and they hold the interpretation. We are the mirror, not the authority.
6. **Blend without erasing disagreement.** When two systems disagree about a person, we show the disagreement. We never average it into mush.
7. **The meta-code is a hypothesis, not a belief.** "Profile-type maps to role in society" is something the data may or may not support. We build to test it honestly, including the chance it is false.

---

## 3. The Gauntlet (adversarial constraints the design must survive)

Every design choice gets stress-tested against these. If a choice fails one, it is wrong.

- **System-agnostic.** Could a user upload a system we have never heard of tomorrow and have it just work, with no code change? If not, we hardcoded a system. Fail.
- **Subject-agnostic.** Does the exact same machinery profile a person, a job candidate, a team, a company, and a brand? If hiring needs a separate build from self-discovery, we duplicated. Fail.
- **Input-agnostic.** Are a birth time, a questionnaire answer, a voice note, a 360 review, and a wearable reading all just "inputs" in the same shape? If each needs bespoke handling, we leaked. Fail.
- **Taxonomy-agnostic.** Is your Greece life-area list just data that another taxonomy could replace? If the five areas are baked in, a founder taxonomy breaks it. Fail.
- **Render-agnostic.** Can the same underlying profile become a one-page blueprint, a hiring scorecard, a dashboard, and a Slack digest, with no new engine work? If a view is hardcoded, fail.
- **Blend-safe.** Can N systems combine into one profile while still surfacing where they conflict? If blending hides disagreement, fail.
- **Time-aware.** Is every profile versioned so we can show drift and the effect of a practice? If it only holds "now," fail.
- **Provenance-complete.** Does every single trait trace to input + system + version? If any claim is unsourced, fail.
- **Consent-native.** Can research run on the aggregate without exposing any individual, and can a person revoke and be removed? If consent is bolted on later, fail.
- **No-truth-claim.** Does every output read as "the lens suggests," never as a fixed verdict about a human being? If it sounds deterministic, fail.
- **Legally clean.** Does it avoid reproducing copyrighted system text and use a legitimate calculation source for charts? If it copies proprietary content, fail.

---

## 4. Hard constraints (the box that eliminates options)

These are decisions that rule choices in or out before research. Draft values, for Caroline to confirm.

- **Privacy level:** high. Birth data and self-reflection are sensitive. Assume the strictest reasonable handling.
- **Data ownership:** the person owns their profile. The business holds only what they consent to, and only the aggregate for research.
- **Platform:** TBD (web first is the likely answer; confirm).
- **Build approach:** TBD (buy/assemble existing calculation engines vs build; research will inform).
- **Legal:** no reproduction of copyrighted Human Design or Gene Keys text/imagery; astrology math from a licensed or open ephemeris.
- **Ethical guardrails:** no medical, psychological, or discriminatory-hiring use; outputs framed as reflection.

---

## 5. The blocking decisions (Caroline fills these in)

The research and the brief are built on sand until these four are answered.

1. **Trait shape.** The one common format every system's output must fit so they can blend and be compared. (Recommendation drafted separately.)
2. **Consent and ownership model.** Who owns a profile, what "anonymous aggregate" means, how revocation works.
3. **The outcome variable.** What "role in society" and "aligned life" map TO. Fulfillment? Stated purpose met? Income? Something self-reported? Name it now or the data cannot answer the meta-code question.
4. **IP approach.** What we license, what we build, what we never copy, for each of the three starting systems.

Quick to lock:
5. Starting life-area taxonomy (your Vision list) and a plain definition of "aligned."
6. Your existing personal questions, gathered into one bank.
7. Platform and privacy posture confirmed.

---

## 6. What the research must answer (feeds L078, systems left unnamed on purpose)

Per Jibran's anti-bias rule, we do NOT hand researchers our three systems. We ask by constraint and question:

- How do existing tools turn a birth moment and a name into a structured personality output? What calculation engines and data sources exist, and what do they cost or require?
- What is legally safe to use from proprietary interpretive systems, and where is the copyright line?
- How do the strongest existing "know yourself" and "find your purpose" products work, and specifically where do they all fall short?
- How is sensitive personal and birth data handled well, legally and ethically?
- Has anyone credibly linked a personality or profile type to real-world role or fulfillment, and how did they measure it?
- What goes wrong when multiple assessment systems are combined, and how have others handled the conflicts?

---

## 7. Open question for Caroline

The single most defining tension: how "believer" vs how "evidence-based" is the public posture? A fully mystical framing and a research-credible framing pull the product in different directions (language, claims, who trusts it, hiring defensibility). This does not change the engine, but it changes the brief. Needs your call.
