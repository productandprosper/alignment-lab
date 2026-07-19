# L078 Research-to-Plan Protocol

**Purpose:** Systematic process for producing a facts-only plan document backed by exhaustive industry research. The output is a situation assessment that design agents consume — no solutions, no bias, only objective facts, constraints, and what the entire industry still gets wrong.

**Trigger:** User says "research plan for X", "create a plan document for X", "L078 research for X", or any request to investigate a capability gap and produce a plan document.

---

## Phase 0: Scope Definition (Before Any Research)

**Input from user:**
1. What capability is missing or needs hardening?
2. What are the non-negotiable constraints? (devices, offline-first, security, etc.)
3. Which project and codebase is affected?

**Output:** A scope block with:
- Capability name
- Affected repos/crates
- Hard constraints (device matrix, offline requirements, security protocol, performance protocol)
- Target plan document path: `.ai-orchestra/projects/{project}/plans/YYYY-MM-DD-{slug}.md`
- Research folder path: `.ai-orchestra/projects/{project}/research/YYYY-MM-DD-{slug}/`

**L079 check:** Enumerate ALL hard constraints BEFORE any research. These define the valid solution space. Any research finding that violates a hard constraint is noted as "eliminated by constraint N" — not presented as an option.

---

## Phase 1: Codebase Audit (What EXISTS Right Now)

**Before any web research, audit the current codebase.**

Launch an Explore agent to:
1. Find every file in the affected crate/module
2. Document every public struct, enum, trait, function
3. Identify what WORKS, what's PARTIAL, what's NOT IMPLEMENTED
4. Find all TODO/FIXME comments related to the capability
5. Document how each host wires the module
6. Record exact data structures with line numbers

**Output:** Section 2 of the plan document — "Current State (Objective Facts from Codebase)" with:
- Module structure table (file → purpose)
- Key data structures (with code blocks and line numbers)
- "What EXISTS and Works" table
- "What Does NOT Exist" table
- Host wiring table
- Relevant TODO comments

**Quality gate:** Every claim must have a file path and line number. No "probably exists" — grep first (L049).

---

## Phase 2: L078 Industry Research (7 Parallel Research Agents)

Launch 7 web research agents IN PARALLEL. Each agent has a specific research mandate. All agents run simultaneously.

### ANTI-BIAS PROTOCOL (NON-NEGOTIABLE — READ BEFORE WRITING ANY AGENT MANDATE)

**The orchestrator MUST NOT name specific systems in research mandates.** Naming systems upfront biases the search — agents confirm what you already know instead of discovering what you don't. The findings then reflect the orchestrator's prior knowledge, not the actual field. "No system has ever done X" is only true within the systems you told the agent to look at.

**The correct mandate structure is: constraint + question. Nothing else.**

Wrong: "Research how VSCode, WASM Component Model, and browser extensions implement plugins."
Right: "Research how production systems solve [constraint]. Find every system that has addressed this. Do not start from any list."

**The 'no one has ever done X' conclusion requires provably exhaustive search.** If the agent was handed a list of 7 systems, the conclusion is "none of these 7 systems have done X." That is not the same claim. The conclusion only earns its strength if the agent was told to find everything and searched openly.

**Multiple agents on the same domain must use different search strategies**, not different named systems. If two agents both start from named systems, you get two biased confirmations. If one agent searches by constraint with no named systems and another searches for what failed/what was abandoned, you get complementary coverage.

**What emerges from the search is the finding. What the orchestrator expected to find is noise.**

---

### Agent 1: Discovery — What Exists (Constraint-Driven)
**Mandate:** Given this constraint: `{constraint}`, what systems have addressed it? Do not start from any list. Search openly for what exists — production systems, research systems, abandoned projects, academic work, any era. The goal is to discover what's out there, not to confirm known systems.

- Find every system that has addressed this constraint
- For each: what mechanism does it use?
- For each: what is the minimum pre-registration cost?
- For each: where does it break down?

**Search strategy:** Start from the constraint as a search term, not from system names. Let the search discover the systems.

### Agent 2: Failures and Abandoned Approaches
**Mandate:** What approaches to `{capability}` have been tried and failed, abandoned, or proven to have hard limits? Search for what didn't work — post-mortems, CVEs, deprecated APIs, projects that were killed.

- Failed approaches and why they failed
- CVEs and security vulnerabilities with exact CVSS scores
- APIs that were deprecated and what replaced them
- Scale walls with exact numbers
- Developer complaints with citations

**Search strategy:** Search for failures, not successes. `{capability} deprecated`, `{capability} CVE`, `{capability} abandoned`, `{capability} why we replaced`.

### Agent 3: Cutting Edge and Research (Beyond Production)
**Mandate:** What exists beyond current production systems for `{capability}`? Academic papers, research OSes, novel approaches, formal verification work, anything that isn't mainstream yet.

- Academic papers (2020–2026) with exact findings
- Research projects with actual implementation status
- Novel mechanisms not yet in production
- What the research community says the production industry gets wrong

**Search strategy:** Search academic databases, GitHub research repos, conference proceedings. `{capability} novel approach`, `{capability} research 2024 2025 2026`, `{capability} formal model`.

### Agent 4: Domain-Specific Deep Dive A
**Mandate:** `{domain_a}` — search this entire domain for how it addresses `{capability}`. Do not start from named systems. Find what exists in this domain, including systems you haven't heard of.

*The orchestrator fills in `{domain_a}` based on the capability — e.g., "operating system compositors", "browser rendering engines", "game engines", "database storage engines". The domain is a category, not a named system.*

### Agent 5: Domain-Specific Deep Dive B
**Mandate:** `{domain_b}` — same structure as Agent 4, different domain. The two domain agents must use different search strategies so findings are complementary, not overlapping.

### Agent 6: Industry Floor and Gaps (L078 Broad Synthesis)
**Mandate:** What is the state of `{capability}` across the entire industry? Search broadly — do NOT anchor on any named systems. The goal is aggregate patterns: what everyone gets right, what everyone gets wrong, what nobody has built.

- What the top implementations share (the floor)
- What ALL implementations still get wrong (the gaps)
- Architectural mistakes the industry keeps repeating
- What a correct implementation would have that nobody has built yet — derived from the gaps, not from opinion

**Critical:** "What nobody has built" must be derived from the gap between what the constraint requires and what the research found. It is NOT the orchestrator's opinion. If the research doesn't support the claim, don't make it.

### Agent 7: Targeted Per-System Deep Dive
**Mandate:** Read the output files from Agents 1-6. Extract every specific named production system found. For each system, research how it implements `{capability}` specifically — not the system in general.

- Per-system: exact mechanism for `{capability}`
- Per-system: exact hard limits (numbers, not descriptions)
- Per-system: known failures specific to `{capability}`
- Per-system: what THIS system gets wrong about `{capability}`

**This agent runs AFTER agents 1-6 complete.** It deepens coverage of what the search discovered — it does not add systems the orchestrator thought of independently.

**Output file:** `07-targeted-best-in-class-deep-dive.md`

### Model Selection (NON-NEGOTIABLE — Cost Control)

**ALL research agents MUST be spawned with `model: "sonnet"`.** Opus is too expensive for parallel web research. The deployer MUST explicitly set `model: "sonnet"` on every Agent tool call — the default model inheritance will use Opus otherwise.

```
// CORRECT — explicit model selection
Agent(subagent_type: "web-researcher", model: "sonnet", prompt: "...")

// WRONG — inherits parent model (Opus), 5-10x more expensive
Agent(subagent_type: "web-researcher", prompt: "...")
```

The codebase audit agent (Phase 1) may use any model since it's a single agent doing file reads.

### Research Agent Instructions (Common to All)

Each agent receives:
```
You are a research agent. Your job is to find FACTS, not opinions.

RULES:
1. Every claim must have a source URL
2. Include exact version numbers, dates, and metrics where available
3. Distinguish between "ships in production" vs "announced" vs "research paper"
4. When a system has a hard limit, state the exact number
5. When a system has a vulnerability, state the CVE number and CVSS score
6. Do NOT recommend solutions — present facts only
7. Do NOT editorialize — "this is elegant" is opinion; "this achieves 3ms median latency" is fact
8. Include code snippets that show the actual API/pattern, not pseudocode
9. For each system studied, include: architecture, key primitive, hard limit, known failure mode
10. End with a "What this system gets wrong" section

OUTPUT FORMAT:
- Summary table at top (system → key finding)
- Numbered sections with source citations
- Code blocks for actual API patterns
- Sources section at bottom with full URLs
```

**Output:** 7 research documents saved to `.ai-orchestra/projects/{project}/research/YYYY-MM-DD-{slug}/`
- `01-core-primitives.md`
- `02-human-interaction-patterns.md`
- `03-local-first-offline-sync.md`
- `04-cutting-edge-research.md`
- `05-production-failures-postmortems.md`
- `06-l078-industry-floor-and-gaps.md`
- `07-targeted-best-in-class-deep-dive.md`

---

## Phase 3: L055 Deepest-Root Analysis

After research completes, trace the L055 causal chain for the capability gap:

1. **Why is this capability missing?** → [immediate cause]
2. **Why [immediate cause]?** → [deeper cause]
3. Continue asking "why?" until hitting a Physics constraint
4. The deepest root IS the fix target
5. Verify: "Is there anything beyond this fix that would eliminate even needing this fix?"

**Output:** Section 1a of the plan document — "L055 Deepest-Root Causal Chain"

---

## Phase 4: L080 Generator Constraint Stack

Stack the hard constraints from Phase 0 and verify that every lazy answer is eliminated:

1. List each constraint
2. For each: what category of solutions does it eliminate?
3. Track survivors after each constraint
4. At the end: how many architectural regions survive?
5. For each obvious "easy" answer, verify it's eliminated by the constraint stack

**Output:** Section 10 of the plan document — "L080 Generator Constraint Stack" with the constraint table and lazy answer test.

---

## Phase 5: Plan Document Assembly

Synthesize all research into a single plan document at `.ai-orchestra/projects/{project}/plans/YYYY-MM-DD-{slug}.md`.

### MANDATORY: Template Conformance

**The plan document MUST conform to `.ai-orchestra/reference/templates/plan-file-template.md` v2.0.**

Before writing the plan document:
1. **READ the template file** — it defines the canonical structure, every mandatory section, and the conformance checklist
2. **Use the template's exact section structure** — Sections 1-6 are fixed (Executive Summary, L055, L063, L069, Constraint Stack, Audit), architecture sections are variable (§7+), trailing sections are fixed (Compliance Trace through Ceiling)
3. **Include the Structural Contract block** immediately after the metadata header
4. **Every task section MUST have all 6 subsections** defined in the template: What, Why (L055 link), Files (with line numbers for MODIFY), Key Implementation Detail, Acceptance Criteria (with verification method), Estimated Scope
5. **Run the Template Conformance Checklist** (at the bottom of the template) before declaring the plan complete — every box must be checked

A plan that omits mandatory sections or has incomplete task specs (L053) is non-conforming and MUST NOT be executed.

### Research-to-Plan Section Mapping

The research phases map to the template's structure as follows:

| Research Phase | Template Section(s) |
|---|---|
| Phase 1 (Codebase Audit) | §6 What Exists Today (Audit) |
| Phase 2 Agent 1-3 (Core/Interaction/Sync) | Architecture sections (§7+) |
| Phase 2 Agent 4 (Cutting-Edge) | §L081 Ceiling You Haven't Hit Yet |
| Phase 2 Agent 5 (Failures) | §Risk Registry (FMEA) |
| Phase 2 Agent 6 (L078 Synthesis) | §L078 Analysis: Industry Standard Is The Floor |
| Phase 3 (L055) | §2 The Problem (L055 Deepest Root) |
| Phase 4 (L080) | §5 Constraint Stack (L079/L080) |

Research findings that don't map cleanly to a single section should be distributed across the appropriate sections — never dumped into a catch-all "Research Findings" blob.

### Content Rules (apply to ALL sections):

- **Facts only.** No solutions, no recommendations, no "we should."
- **No bias.** Present what IS, not what you think should be.
- **Every claim sourced.** File paths for codebase facts, URLs for industry facts.
- **Exact numbers.** "51,200 events" not "tens of thousands."
- **Code blocks.** Show actual data structures, not prose descriptions.
- **Tables over prose.** Comparisons, matrices, and inventories in tables.
- **"What they get wrong" is the most valuable section.** This is where our competitive advantage lives.
- **L053 task completeness.** Every task section must be executable by an agent with zero investigation. If you can't specify line numbers, the research phase was incomplete — go back to Phase 1.

---

## Phase 6: Audit Convergence (MACP Protocol)

After the plan document is written, run it through audit convergence:

### Round Structure:
1. Spawn 2-3 convergence agents (different models if available)
2. Each agent independently audits the plan document against:
   - L055: Is the causal chain traced to bedrock?
   - L063: Does every requirement address a category, not an instance?
   - L069: Are there 3+ requirements with the same shape that should be a single primitive?
   - L078: Does the research cover the industry floor AND what they get wrong?
   - L079: Are ALL hard constraints enumerated?
   - L080: Does the constraint stack eliminate all lazy answers?
   - SSOT: Is every fact stated once with a single source?
   - Completeness: Are there gaps in the research? Missing systems? Missing failure modes?
3. Orchestrator reads all audit reports
4. Orchestrator updates the plan document, incorporating valid findings
5. If audits found substantive issues → another round
6. If audits found only minor issues → plan document is complete

### Audit Agent Instructions:
```
You are auditing a plan document for 1000x compliance.

READ the plan document. Then answer EACH of these questions:

1. L055 CHAIN: Is the deepest root actually at bedrock? Can you ask "why?" one more level?
2. L063 CATEGORIES: Does any requirement fix an instance rather than the category?
3. L069 PRIMITIVES: Are there 3+ requirements that are configurations of the same primitive?
4. L078 FLOOR: Is the industry research comprehensive? Missing major systems or failure modes?
5. L079 CONSTRAINTS: Are ALL hard constraints listed? Missing device types? Security gaps?
6. L080 GENERATOR STACK: Are there lazy answers that survive the constraint stack?
7. SSOT: Is any fact stated in multiple places with potential for divergence?
8. FACTS vs OPINIONS: Does the document contain any recommendations or solutions? (It should not.)
9. COMPLETENESS: What research gaps exist? What questions should have been asked but weren't?
10. ACCURACY: Any claims that seem wrong, outdated, or unverified?

For each finding: state the section, the issue, and the specific fix needed.
Do NOT rewrite sections — state what's wrong and what's missing.
```

### Handling Stale References Across Rounds:
- Later audit rounds may reference content from earlier versions of the document
- If an audit finding references something that was already fixed in a previous round, note "ALREADY ADDRESSED in round N" and skip
- If an audit finding contradicts a previous round's finding, trace to the source and resolve based on which has stronger evidence

---

## Quality Checklist

Before declaring the plan document complete:

```
PROCESS GATES:
- [ ] Phase 0: Scope defined with hard constraints
- [ ] Phase 1: Codebase audit with file paths and line numbers
- [ ] Phase 2: 7 research documents saved to research folder (01–07)
- [ ] Phase 3: L055 chain traced to bedrock
- [ ] Phase 4: L080 constraint stack eliminates all lazy answers
- [ ] Phase 5: Plan document assembled conforming to plan-file-template.md v2.0
- [ ] Phase 6: At least 1 audit convergence round completed

TEMPLATE CONFORMANCE (plan-file-template.md v2.0):
- [ ] Structural Contract block present after metadata
- [ ] Template Version: 2.0 in metadata header
- [ ] ALL mandatory sections present (§1-§6, Compliance Trace, Performance, L077, L078, FMEA, Acceptance, Not In Scope, Audit Trail, Ceiling)
- [ ] Every task section has ALL 6 subsections (What, Why, Files, Key Detail, Acceptance, Scope)
- [ ] Every MODIFY entry has line numbers or struct/function names
- [ ] Zero "TBD" / "investigate" / open questions in task sections (L053)
- [ ] Template Conformance Checklist at bottom of template — all boxes checked

CONTENT QUALITY:
- [ ] Every claim has a source (file path or URL)
- [ ] Zero solutions or recommendations in the document
- [ ] Zero opinions — only facts
- [ ] "What they all get wrong" section is the most detailed section
- [ ] Research folder has README.md
```

---

## File Locations

| Artifact | Path |
|----------|------|
| Plan document | `.ai-orchestra/projects/{project}/plans/YYYY-MM-DD-{slug}.md` |
| Research documents | `.ai-orchestra/projects/{project}/research/YYYY-MM-DD-{slug}/` |
| Research README | `.ai-orchestra/projects/{project}/research/YYYY-MM-DD-{slug}/README.md` |

---

## Two Modes: Architecture Plan vs Competitive Analysis

This skill covers two distinct use cases that share the same L078 research process but diverge in output:

### Mode A: Architecture Plan (default)
**Trigger:** "research plan for X", "create a plan document for X", capability gap investigation
**Output:** Plan document at `.ai-orchestra/projects/{project}/plans/YYYY-MM-DD-{slug}.md`
**Phases:** All 6 phases (codebase audit → research → L055 → L080 → plan doc → audit convergence)

### Mode B: Competitive Analysis
**Trigger:** "competitive analysis of X vs Architect", "research Architect vs X", "add X to competitive landscape"
**Output:** 6 numbered research files + consolidated file (same name as folder) + competitive landscape update
**Phases:** Steps 0-5 of `competitive-analysis-l078.md` prompt (no codebase audit, no plan template)

**Key differences for Mode B:**
- Phase 1 (codebase audit) is replaced by reading ARCHITECT's relevant docs — understand what we're comparing AGAINST before researching the competitor
- No plan template conformance — output is the consolidated competitive analysis file, not a plan doc
- **Consolidated file naming rule:** File must have the EXACT SAME NAME as the research folder and be placed WITHIN that folder
  - Folder: `research/2026-03-18-architect-vs-temporal/`
  - Consolidated: `research/2026-03-18-architect-vs-temporal/2026-03-18-architect-vs-temporal.md`
- After consolidated file is written, update `docs/proof/market/competitive-landscape.md` in the architect repo
- Full process documented in: `.claude/prompts/competitive-analysis-l078.md`

---

## Example Invocations

**Credentials vault hardening:**
- Scope: `_secretAccess` primitive persistence + multi-device sync
- Constraints: 8 device types, offline-first, 1000x security protocol
- Output: `plans/2026-02-28-credentials-vault-production-hardening.md`
- Research: `research/2026-02-28-credentials-vault/` (inline in plan doc for this one)

**Workflow engine durability:**
- Scope: Durable execution + crash recovery + multi-device handoff
- Constraints: 9 device types, offline-first, 1000x security + performance protocols
- Output: `plans/2026-02-28-workflow-engine-durability.md`
- Research: `research/2026-02-28-workflow-engine-durability/` (6 documents)

**Architect vs Temporal.io (Mode B — competitive analysis):**
- Trigger: "competitive analysis Architect vs Temporal"
- Step 0: Read `docs/guides/workflow-engine/workflow-engine-guide.md` + competitive-landscape.md EdgeJS entry (format reference)
- Research folder: `research/2026-03-18-architect-vs-temporal/`
- 6 agents: core architecture, dev experience, deployment, alternatives, failures, industry floor
- Consolidated: `research/2026-03-18-architect-vs-temporal/2026-03-18-architect-vs-temporal.md`
- Landscape update: Category 2 (Workflow/Automation Platforms) in competitive-landscape.md
