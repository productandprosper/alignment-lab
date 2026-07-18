# Alignment Engine — Research Findings (facts only)

Facts-only situation assessment to inform the product brief. No product recommendations here; those live in chat. Method: fan-out web research across 6 angles, 30 sources fetched, 122 claims extracted, 25 adversarially verified (23 confirmed, 2 refuted). Date: 2026-07-18.

Confidence tiers used below: HIGH = verified 3-0 or near-unanimous with primary sources. MEDIUM = surfaced from a fetched source extract but not carried through final verification (real, but treat as leads not settled fact).

---

## Bottom line

There is a hard line and a soft line. The hard line is legal: the chart math is free to use, but the branded words and text of Human Design and Gene Keys are aggressively fenced, and anything touching hiring or EU users pulls in real regulation. The soft line is evidence: mainstream personality science barely predicts life outcomes, and the esoteric systems have essentially no supporting evidence at all. Both lines point at the same product posture you already chose: compute your own charts, write your own words, and frame everything as a mirror rather than a prediction.

---

## Q1. Legal and IP  (HIGH confidence)

- **The calculation is not owned; the interpretation and branding are.** Turning birth data into planetary positions and I Ching gates is a mathematical method, and methods are not copyrightable. What is protected is the expressive layer: the written interpretations, the artwork, the trademarked terms.
- **Human Design.** Jovian Archive Media (Singapore) claims exclusive worldwide rights to the Human Design System and all of Ra Uru Hu's works across every medium, including text, artwork, and computer code, and prohibits reproduction or derivative works without written permission. It owns the registered marks **"The Rave BodyGraph"** and **"Rave Mandala."** Its official software is Maia Mechanics.
- **Gene Keys.** "Gene Keys" is a registered trademark of Gene Keys Publishing Ltd (Richard Rudd, a former senior Human Design teacher who built Gene Keys as an evolution of HD).
- **Caveat, verified:** the specific claim that the bare words "THE HUMAN DESIGN SYSTEM" are a clean registered US word mark owned by the Singapore entity was **refuted** in verification. Do not assume the system name itself is a locked word mark. Rely on the confirmed marks (Rave BodyGraph, Rave Mandala) and the broad asserted copyright.
- **Notable but lower-tier (MEDIUM):** a search source reports that in June 2020 the **Court of Florence ruled there can be no copyright over the Human Design system itself** (Jovian's Italian licensee lost a suit against a publisher). This suggests the copyright claims over the *system* may be weaker than asserted, while claims over specific *text and artwork* remain strong. Worth a proper legal check, not to be relied on as settled.
- **Astrology terminology** (Sun in Aries, houses, aspects) is generic public domain vocabulary, not owned by anyone.
- **The compliant path other apps use:** license or build your own calculation engine, write original interpretation text, and avoid the trademarked brand terms in your product's naming and output.

## Q2. Calculation engines and data sources  (HIGH confidence)

Buy-vs-build is a real spectrum, not one answer. The same core engine (Swiss Ephemeris) underlies astrology, Human Design, and Gene Keys, because all three start from planetary positions.

- **Swiss Ephemeris** (the planetary-position core): dual-licensed. Free under **AGPL**, but AGPL forces you to open-source your entire app/service. To keep the app closed, you buy the **Professional license**, a one-time fee around **700 CHF** (a signed contract with Astrodienst, required before you launch). Prior pricing tiers have varied, so confirm current terms.
- **Human Design, open source:** `hdkit` (MIT license, free for commercial use) generates bodygraphs and planetary data from birth data. Note it was archived read-only in Feb 2026, so it would need maintaining.
- **Human Design, hosted API:** humandesignapi.nl, roughly **€18.75/mo to €39.58/mo** (or ~€1,200 lifetime), metered by monthly request credits.
- **Astrology, hosted API:** Prokerala, **free tier (5,000 credits/mo) up to ~$99/mo**, produces natal charts, positions, and aspects for Western and Vedic.
- **Gene Keys:** no dedicated engine needed. It maps the same 64 gates (from the HD/ephemeris calculation) onto Richard Rudd's shadow/gift/siddhi framework. You compute the gates yourself and write your own meaning.

## Q4. Sensitive data and hiring risk  (HIGH confidence)

- **Birth data plus belief inferences can be "special category" data under GDPR.** Article 9 does not list astrology or personality as sensitive, but it does list "religious or philosophical beliefs," and the UK regulator (ICO) states that **inferred details count as special category data when the inference is intentionally drawn or used to treat someone differently.** A product that infers spiritual/personality profiles plausibly lands here for EU/UK users.
- **The requirement:** processing special category data needs BOTH a normal lawful basis (Article 6) AND a separate Article 9 condition. Explicit consent is one path.
- **Caveat, verified:** the claim that explicit consent is the *only* available basis was **refuted**. Other Article 9 conditions can apply. So consent is the likely path but not the sole one.
- **US sensitive-data law (CPRA and similar):** sensitive personal info carries opt-out/limitation rights; belief-adjacent inferences are treated carefully.
- **Hiring is the sharpest risk.** The EEOC explicitly treats **personality tests as employment "selection procedures"** subject to Title VII. If a tool is used in hiring and disproportionately screens out a protected class, it can create **disparate-impact liability** unless it is job-related and a business necessity. (Federal enforcement posture is shifting in 2025, but private lawsuits remain fully available.) Any hiring use needs real legal care and probably a "reflection, not a screen" framing with human decision-making.

## Q3. Competitor landscape and white space  (MEDIUM confidence, from source extracts)

- **Market:** the astrology app market was about **$4.02B in 2024**, projected to ~**$29.82B by 2033** (~25% CAGR). Real money, real growth.
- **How the leaders position:** Co-Star brands itself as a "legitimate tool for self-care," not fortune-telling. The Pattern deliberately uses **psychological and self-help language instead of astrology jargon to avoid the "new-agey" stigma**, sitting between mysticism and mainstream. This is essentially the "middle" position, so parts of the middle are already occupied on the astrology side.
- **The secular side:** CliftonStrengths (177 paired statements, 34 themes), Enneagram, Big Five, Crystal, etc., own the credible/corporate end.
- **The apparent gap (to validate):** no dominant product **blends multiple independent systems and shows where they converge or disagree**, tracks alignment **over time**, and writes in a single trusted human voice. The single-system apps go deep on one lens; the psychometric tools have no soul; the astrology apps rarely integrate non-astrology systems or do honest cross-system convergence. That convergence-and-honesty position is the plausible white space, but the research did not fully verify it, so treat it as a strong lead to confirm.

## Q5. Profile-to-outcome evidence  (MEDIUM confidence, from source extracts)

This is the humbling section, and it directly shapes what claims you can honestly make.

- **Big Five** is the scientifically respected framework (23,000+ citations, validated in 40+ languages, good reliability). Even so, its outcome prediction is modest: the classic Barrick & Mount 1991 meta-analysis found **conscientiousness** was the one trait with consistent (but not large) validity for job performance.
- **MBTI** is popular but weak: up to **50% of people get a different type on retest** after five weeks, versus Big Five test-retest above 0.80. Widely criticized as not predictive.
- **Astrology:** the Carlson double-blind test (published in Nature, 1985) found astrologers matched charts to people **no better than chance.**
- **Human Design:** **no body of peer-reviewed research** showing it predicts personality, health, behavior, compatibility, or any outcome.
- **The Barnum/Forer effect:** people rate vague, universal personality statements as highly accurate about themselves (Forer 1949: identical generic profile rated 4.30 out of 5). This is the mechanism that makes any profiling tool *feel* accurate regardless of whether it is.
- **Implication for the meta-code claim:** a defensible "profile-type maps to role or fulfillment" claim would require measuring an honest outcome (self-reported alignment or fulfillment over time is the cleanest), large numbers, and controls against the Barnum effect. You cannot honestly claim predictive validity for the esoteric systems. You *can* honestly study whether people who use the mirror report feeling more aligned over time, which is a wellbeing claim, not a mystical one.

---

## Verified refutations (things NOT to say)
1. Do not claim "The Human Design System" is a registered US word mark held by Jovian. (Refuted 1-2.)
2. Do not claim GDPR explicit consent is the only lawful basis for this data. (Refuted 0-3.)

## Open questions the research did not close
- The real-world **enforcement track record**: have HD/Gene Keys rights-holders ever successfully forced an app to change terminology? (The Florence ruling hints enforcement is weaker than the claims.)
- What specific **anonymization standard** would take exact birth date/time/place plus belief-inferences out of GDPR special-category scope, given re-identification risk from exact birth data.
- Q3 and Q5 deserve a second focused pass if we want the white-space and evidence claims fully verified rather than lead-grade.

## Sources (selected primary)
Jovian Archive Terms; genekeys.com; Swiss Ephemeris licensing (astro.com); hdkit (GitHub); humandesignapi.nl; Prokerala; ICO special-category guidance; gdpr-info.eu Art. 9; EEOC selection-procedures guidance; Barrick & Mount 1991; Carlson 1985 (Nature); Forer/Barnum. Full list in the workflow output.
