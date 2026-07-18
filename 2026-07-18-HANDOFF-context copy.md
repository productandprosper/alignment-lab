# Alignment Engine — Session Handoff / Context

Purpose of this file: a self-contained brief so a different chat/branch can continue this work cold, with no access to the originating conversation. Read this top to bottom, then read the four companion docs listed at the end.

Owner: Caroline Grace (caroline@productandprosper.com). Date started: 2026-07-18.

---

## 1. What we are building

Working name: **the Alignment Engine** (also called the Blueprint, the Mirror, the Meta-Code project).

A web app that profiles a person through multiple interpretive systems (starting with Human Design, Gene Keys, Western astrology; plus numerology including Chaldean, and later MBTI, CliftonStrengths, etc.), translates it into plain English in Caroline's voice, shows where the systems converge (the "throughline"), measures how aligned someone's life is to that blueprint across life areas, tracks it over time, and eventually finds patterns across many people (Caroline's "meta-code of our individual meta-codes" thesis).

It is the diagnostic layer under **The Personal Lab**'s founder-alignment thesis, and is meant to feed hiring, the Personal Brand Builder, and the Founder Accelerator. Part of a larger consciousness / human-alignment concept Caroline is developing. Core belief: alignment between a person and their life is the number one priority, and the tool is a mirror that helps people see and close that gap.

## 2. The method we are using (do not skip)

This is being built with **Jibran's Master Files** methodology (located at `All/Jibran's Master Files/` in this Drive). Two rules govern everything:

- **L124: a feature idea is a primitive-discovery trigger, not a build ticket.** We do not build named features one by one. We find the deep primitive they all configure.
- **Physics vs Society:** the engine (Physics) must NEVER hardcode the name of any system. Human Design, astrology, Gene Keys, numerology, and Caroline's own frameworks are all "Society" = swappable data packs. If adding a new system requires an engine change, the design has failed.

If you are continuing this work, hold these two lines above all else.

## 3. The core design (already decided)

- **One deep primitive:** everything is a *typed, provenanced assertion about a Subject, over time*. A birth fact, a chart placement, a question answer, an alignment score, a suggested practice, a discovered pattern are all the same shape: a note attached to a subject, tagged with which system produced it, from which input, and when.
- **Blind nouns:** Subject (person/candidate/team/company), Signal (any raw input), Lens/System (swappable pack), Trait/Code (a derived descriptor), Domain (a life area).
- **Blind verbs:** Derive (run a system), Elicit (ask a question), Compare/Score (measure a gap; this one verb does self-alignment AND hiring fit AND compatibility), Recommend (suggest a practice), Snapshot (version over time), Aggregate/Pattern (find cross-person patterns), Render (show it back as any view), Gate (consent/access).
- **The trait shape is the single most important technical decision.** Every system's output becomes the same note with ten fields, the critical one being a **shared facet** (a common dimension like "energy and drive," "how they decide," "core gift"). The shared facet is what lets different systems blend and lets us surface where they agree or disagree. Full spec in the trait-shape doc.

## 4. Positioning and the honest claim (decided)

- Deliberately the **MIDDLE** between mystical/woo and corporate/psychometric. The honesty is the differentiation: when systems disagree, we show it rather than averaging it away.
- **Honest claim (important, legally and ethically):** NOT "your chart predicts your purpose/future." Research confirms no system reliably predicts life outcomes (even Big Five barely does; the Barnum effect makes any profile feel accurate). The defensible claim is: *using this mirror helps people feel more understood and build lives that are more aligned over time* = a wellbeing claim.
- **North-star outcome variable:** self-reported alignment / fulfillment over time. This is the only honest measure and it is what the cross-person "meta-code" research must be built around.

## 5. Key constraints from research (all in the research-findings doc)

- **Legal / IP:** the chart CALCULATION is free (math, not copyrightable). The branded WORDS, text, and artwork of Human Design and Gene Keys are protected. Compliant path = compute our own charts + write original interpretations in Caroline's voice + avoid trademarked terms. "Rave BodyGraph" / "Rave Mandala" are real marks. Do NOT claim "The Human Design System" is a registered US word mark (refuted). A 2020 Court of Florence ruling found no copyright over the HD system itself (suggests enforcement is weaker than claimed; still play safe).
- **Calculation engines:** Swiss Ephemeris powers all three systems. ~700 CHF one-time for a closed-source Professional license, or free under AGPL (forces open-sourcing the whole app). hdkit (MIT) for Human Design, archived Feb 2026. Hosted APIs: humandesignapi.nl (~€19-40/mo), Prokerala astrology (free to ~$99/mo). Buy-vs-build is a real spectrum, decided at build time. Cheap and buildable.
- **Sensitive data:** birth data + belief inferences likely = GDPR Article 9 special category for EU/UK users; need explicit consent (not the only lawful basis, but the likely one). People own their profile; cross-person research on anonymized aggregate only.
- **Hiring is the sharp legal risk:** personality tools in hiring = Title VII selection procedures = disparate-impact liability. Any hiring use needs a lawyer and a "reflection, not automated screen, human decides" framing.

## 6. Caroline's voice and content assets

- Interpretation writing should use Caroline's **newsletter "Coach" voice**: warm, direct, tactical, soft heart, teaches by showing the pattern, names the throughline. NOT the sales-proposal voice. **Hard rule: NO em-dashes.** Voice guides: `Caroline Grace Personal Brand/Caroline's Newsletter Style Guide.md` and `Caroline's Emails & Messages Style Guide.md`.
- **The output format already exists by hand:** `Personal/About Me/caroline_profile.md` is Caroline's own multi-system profile with a "Cross-Framework Synthesis" section that IS the shared-facet convergence, rendered manually. Use it as the reference for what a finished profile looks like.
- Caroline's elicitation IP (the question bank) is captured in the question-bank doc; its section 7 ("the deeper throughline") is the meta-code concept in her own words, and its "principles" are the product's ethical guardrails.

## 7. Status and next step

Done: primitive design, scope + gauntlet + first principles, trait-shape spec, question bank captured, facts-only research pass, one-page shareable brief.

Open decisions for Caroline (quick): confirm platform (web assumed), confirm privacy posture, and formally lock the outcome variable and consent model.

Next step: focused product definition and a first build plan. (Optional: a second research pass to fully verify competitor white-space and the evidence base, which came back as strong leads rather than settled.)

Not yet built: nothing has been coded. Eventual build stack likely mirrors the Faire Growth OS pattern (Next.js + a database + Clerk auth + Resend + an Anthropic API key for voice interpretation + a chart calculation engine).

## 8. Companion files (all in this folder: `The Personal Lab/Alignment Engine/`)

- `2026-07-18-scope-and-constraints.md` — scope, first-principles axioms, the adversarial gauntlet, hard constraints, the blocking decisions.
- `2026-07-18-trait-shape-recommendation.md` — the canonical trait/note format (the key technical decision).
- `2026-07-18-question-bank.md` — Caroline's elicitation IP, mapped to shared facets and guardrails.
- `2026-07-18-research-findings.md` — facts-only research (legal, engines, data/hiring, competitors, evidence), with confidence tiers and verified refutations.
- `2026-07-18-one-page-brief.md` — the shareable outward summary.
