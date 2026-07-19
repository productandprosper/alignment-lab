# Lessons Learned (Detailed)

**Purpose:** Full details for each lesson. Quick reference → [memory-lessons-learned.md](memory-lessons-learned.md).

**SYNC REMINDER:** When adding a new lesson, you MUST update BOTH files AND evaluate structural enforcement:
1. Add to [memory-lessons-learned.md](memory-lessons-learned.md) (quick reference table + DO/DON'T lists)
2. Add full details here (this file)
3. **Evaluate structural enforcement:** Can this lesson be enforced via `.claude/hooks/lesson-rules.json`? Check the 4 rule types (command, content, path, command_requires). If the lesson's violation has a detectable pattern (regex on commands, file content, or file paths), ADD a rule to `lesson-rules.json`. The engine (`lesson-enforcer.sh`) handles enforcement automatically — you just add 4-6 lines of JSON. If the lesson is purely about design decisions or thinking patterns (no detectable code/command pattern), skip this step.

**AUTO-ADD TRIGGER:** If the user expresses frustration, annoyance, or corrects you on something, it probably means a NEW LESSON should be added. Don't wait to be told - proactively add it to both files.

---

## L001: Self-Contained Feature Folders

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

Traditional folder structures scatter related code:
```
❌ /components/MyFeature.tsx
❌ /hooks/useMyFeature.ts
❌ /utils/myFeatureHelpers.ts
❌ /types/myFeature.types.ts
❌ /services/myFeature.service.ts
```

This causes:
- Lost code during big breaks from coding
- AI assistants missing context
- Difficult to port features between projects
- Hard to understand feature boundaries

### The Solution

Everything for a feature lives in ONE folder:
```
✅ /components/my-feature/
├── core/           # Pure logic, platform-agnostic
├── domain/         # Business rules, types
├── services/       # Feature-specific services
├── utils/          # Feature-specific utilities
├── view/           # React components
├── worker/         # Web workers if needed
└── host/           # Platform adapters
```

### The Rule

**If a feature needs a hook, util, type, or service - it goes IN the feature folder, not scattered elsewhere.**

### Reference Implementation

- `/src/components/composition-engine/universal/`
- `/src/components/composition-engine/command-palette/`
- `/src/components/composition-engine/editor/`

---

## L002: Platform-Agnostic Core with Thin Hosts

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

Platform-specific code mixed with business logic makes porting impossible.

### The Solution

1. **Core folder:** Pure logic with ZERO platform dependencies
2. **Host folder:** Thin adapters for each platform

```
/universal/
├── kernel/          # Pure TypeScript, ~3000 lines, zero dependencies
│   ├── kernel.ts    # tick(state, input) → nextState
│   └── ...
└── host/            # Platform adapters (THIN)
    ├── i-host.ts    # Interface contract
    ├── web-react/   # React/DOM implementation
    ├── ios/         # iOS Swift shim
    ├── android/     # Android Kotlin shim
    └── ...
```

### The Rule

**Core logic should be testable without any platform. If it imports React, DOM, or native APIs - it belongs in /host/.**

---

## L003: Backend-Agnostic Data Layer (DatabaseSlot) {#l003-backend-agnostic-data-layer}

**Category:** Data / Architecture
**Priority:** HIGH
**Supersedes:** Original L003 ("Use Turso for local-first + cloud") — Turso remains the DEFAULT DataBackend but the architecture is now backend-agnostic.
**Related:** L002 (core = pure logic, host = platform adapters) — L003 is L002 applied to the data layer.

### The Evolution

**Original (pre-DatabaseSlot):** "Use Turso (libSQL) for database" — treated Turso as THE database layer. The SDK singleton `syncDb` was hardwired to sync-wasm. EEAF was locked to LibSQL/SQLite.

**Current (post-DatabaseSlot):** The `DatabaseSlot` primitive (see [Multi-Database EEAF Injection Architecture](../../projects/architect/plans/2026-02-26-multi-database-eeaf-injection-architecture.md)) makes the data layer backend-agnostic. Every database connection is a named `DatabaseSlot` holding a generic `DataBackend` + EEAF schema state + sync config + lifecycle. Turso/libSQL is the DEFAULT DataBackend (local-first with cloud sync via embedded replicas), but any backend implementing the `DataBackend` trait works: Postgres, bare SQLite, custom backends.

### The Rule

1. **Default:** Turso (libSQL) — local-first, cloud sync via embedded replicas, SQLite built in Rust, edge databases
2. **Architecture:** Backend-agnostic via `DataBackend` trait. Turso is ONE implementation, not THE database layer
3. **Primitive:** `DatabaseSlot` — a named instance with its own DataBackend, EEAF schema state, sync config, lifecycle
4. **EEAF injection:** Works on ANY DataBackend via `slot.ensureEeafSchema()`, not hardwired to sync-wasm
5. **Multi-database:** `SlotRegistry` (`HashMap<String, Arc<DatabaseSlot>>`) replaces singleton `syncDb`

### Why NOT Lock to Turso

- Customers with existing Postgres need EEAF without migrating databases
- Multi-database use cases (analytics DB + app DB + credentials DB) require independent slots
- Backend-agnostic = L002 compliance at the data layer — core logic programs to `DataBackend` trait, not sync-wasm API
- Locking to one backend was an L076 violation — the correct generic solution (DatabaseSlot) was identified and built

### Default Backend: Turso (Why It's Still the Default)

- SQLite built in Rust — local-first by physics
- Cloud sync via embedded replicas — zero config for -1000 IQ users
- Edge databases for global distribution
- No vendor lock-in (it's just SQLite underneath)
- Supabase: Cloud-first, not local-first (keep for Tennis business only)
- Raw SQLite: No cloud sync built-in (but supported as a DataBackend for local-only)
- Firebase: Vendor lock-in, not SQLite-compatible

---

## L004: BYOS - Bring Your Own Storage

**Category:** Storage
**Priority:** CRITICAL

### The Problem

Every software (eden.so, Notion, etc.) forces you into their cloud:
- Eden.so: $80-100/month for 2TB
- 20TB would cost ~$800/month
- **Nobody has that kind of money**

### The Solution

**Architect doesn't care where you store your data.**

User chooses:
- Local HDD (20TB for one-time purchase)
- Local SSD (portable for travel)
- iCloud / Dropbox / Google Drive
- Our cloud (if they want to pay us)
- Any combination

### How It Works

```
┌─────────────────────────────────────────┐
│         ARCHITECT DATABASE              │
│   (Knows WHERE everything is located)   │
├─────────────────────────────────────────┤
│ Asset Record:                           │
│ {                                       │
│   id: "abc123",                         │
│   name: "video.mov",                    │
│   storage_location: "hdd://WD_20TB/...",│
│   file_size: 10_000_000_000             │
│ }                                       │
└─────────────────────────────────────────┘
          │
    ┌─────┴─────┬─────────┬────────┐
    ▼           ▼         ▼        ▼
  HDD        SSD      Dropbox    S3
```

### The Analogy

**Public libraries** have one database to see where books are located across ALL branches.
**Car dealerships** have back offices to find cars across ALL locations.
**Architect** does the same for your files.

---

## L005: Architect is Clothing

**Category:** Storage
**Priority:** CRITICAL

### The Insight

> "Architect is clothing. It's smart enough to know where all that big expensive data storage stuff is. It then does it - it has a database that models all the information."

### What This Means

- Architect wraps around your data, wherever it lives
- It doesn't own your files
- It doesn't lock you in
- It just knows where everything is

### Implementation

When user clicks "Add Assets":
1. User chooses WHERE to store (HDD, SSD, cloud, internal)
2. Architect database records the location
3. When AI needs the asset, Architect knows exactly where it was last stored

---

## L006: Don't Recreate External Tools

**Category:** Integration
**Priority:** HIGH

### The Problem

Temptation to rebuild everything from scratch.

### The Solution

**Don't recreate tools like Pandoc, FFmpeg, etc. Just call them.**

Artifacts are separate from the EEAF data model:
- FFmpeg outputs → MP4 files
- Pandoc outputs → PDF files
- Premiere outputs → XML project files

These are "outputs that get pooped out from the byproduct of your obsession."

### The Rule

**If a tool exists and works, integrate with it. Don't rebuild it.**

---

## L007: Clean Rust from architect-minimal-rust-backend

**Category:** Code Style
**Priority:** HIGH

### The Source

`/Users/brianakhtar/dev/architect-minimal-rust-backend` contains "god-level" clean Rust code.

### Use For

- Code style inspiration
- Architecture patterns
- Clean abstractions
- Minimal, correct implementations

### The Rule

**When writing Rust for Architect, reference this codebase for style guidance.**

---

## L008: Stop Assuming Old Code

**Category:** Debugging
**Priority:** CRITICAL

### The Problem

When something doesn't work, AI assumes:
- "You're running old code"
- "The server needs to restart"
- "The binary is stale"
- "You're testing against old code"

This is almost NEVER the actual problem.

### The Solution

**ASK THE USER TO COPY/PASTE THEIR TERMINAL OUTPUT**

Say:
- "Can you copy and paste what's in your terminal right now?"
- "Can you paste the most recent logs from your dev server?"
- "What do you see in the terminal output?"

### How to Actually Debug

1. Check if the **code actually returns what you think it returns**
2. Test the actual function logic, not just "did it compile"
3. Look at what the AI model is RECEIVING, not just what the backend sends
4. **ASK FOR TERMINAL OUTPUT** instead of guessing

### The Rule

**NEVER say "restart server" or "old code" unless you have PROOF. ASK for terminal output first.**

---

## L009: Tauri Parameter Naming

**Category:** Tauri
**Priority:** CRITICAL

### The Problem

Tauri automatically converts Rust snake_case parameters to JavaScript camelCase.

### Backend (Rust) uses snake_case:
```rust
#[tauri::command]
pub async fn creation_get_composition_nodes(
    composition_id: String,  // ← snake_case in Rust
) -> Result<Vec<CompositionNode>, String> {
    // ...
}
```

### Frontend (TypeScript) MUST use camelCase:
```typescript
// ✅ CORRECT - use camelCase
invoke('creation_get_composition_nodes', { compositionId })

// ❌ WRONG - will fail with "missing required key compositionId"
invoke('creation_get_composition_nodes', { composition_id: compositionId })
```

### The Error You'll Get If Wrong:
```
invalid args `compositionId` for command `creation_get_composition_nodes`:
command creation_get_composition_nodes missing required key compositionId
```

### Common Parameters:
- `composition_id` → `compositionId`
- `branch_id` → `branchId`
- `parent_op_id` → `parentOpId`
- `asset_id` → `assetId`
- `span_id` → `spanId`

### The Rule

**Backend Rust: snake_case. Frontend JS: camelCase. Tauri auto-converts.**

---

## L010: Tauri Enum Variants

**Category:** Tauri
**Priority:** CRITICAL

### The Problem

Enum variants also follow snake_case conversion when using `#[serde(rename_all = "snake_case")]`.

### Backend Rust enum:
```rust
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OpKind {
    CreateNode,      // ← PascalCase in Rust
    DeleteNode,
    SetNodeMeta,
}
```

### Frontend MUST send snake_case:
```typescript
// ✅ CORRECT - use snake_case
{ kind: 'create_node', payload: { ... } }

// ❌ WRONG - will fail
{ kind: 'CreateNode', payload: { ... } }
```

### The Error You'll Get:
```
unknown variant `CreateNode`, expected one of `create_node`, `delete_node`...
```

### Common OpKind Variants:
- `CreateNode` → `create_node`
- `DeleteNode` → `delete_node`
- `CreateEdge` → `create_edge`
- `SetNodeMeta` → `set_node_meta`

### The Rule

**Rust enums: PascalCase. JS strings: snake_case. Check the serde attribute.**

---

## L011: 1000X God-Level Standard

**Category:** Code Quality
**Priority:** CRITICAL

### The Standard

Every piece of code must be **1000X god-level**, architected from **first principles**.

See [prompt_deep_research_1000x_god_level_setup.txt](../prompt_deep_research_1000x_god_level_setup.txt) for the full mandate.

### Core Requirements

- **Minimal, non-verbose, elegant, concise** - No bloat, no waste
- **Perfect separation of concerns** - Pure core logic, thin adapters
- **Framework-agnostic, platform-agnostic** - Portable to iOS, Android, web, desktop, AR/VR, brain-computer interfaces
- **Hardcore DRY principles** - Never repeat yourself
- **Bowling alley guardrails** - So foolproof a zero-IQ agent can't make mistakes

### Non-Negotiable Standards

1. **World-Class Documentation** - Every file starts with path, purpose, invariants, security considerations
2. **Machine-Readable Schemas** - Formal specifications as canonical source of truth
3. **Conformance Test Suite** - Predefined inputs/outputs, CI gatekeeper
4. **Structured Errors** - Machine-readable with codes and remediation hints
5. **Performance Contracts** - Microbenchmarks that fail build on regression
6. **Inherent Observability** - Structured logging and metrics for all operations

### The Rule

**Code must be so clean, minimal, and infinitely extensible that world-class engineers would weep with envy.**

---

## L012: AI Workflow System (ai_module/)

**Category:** AI Development
**Priority:** HIGH

### The System

The `/ai_module/` folder contains a comprehensive agent orchestration system for AI-assisted development.

### Core Modules

| Module | Purpose |
|--------|---------|
| `module_core_universal_agent.md` | Master template for all AI agents |
| `module_core_fio_mindset.md` | "Figure-It-Out" - transform "I can't" into "How can I?" |
| `module_core_memory_operations.md` | Working memory, long-term memory, handoffs |
| `module_core_information_state.md` | Track what's known, unknown, assumed |
| `module_core_handoff_protocols.md` | Agent-to-agent context transfer |
| `module_core_testing_framework.md` | Test-first development, conformance testing |
| `module_core_error_prevention.md` | Proactive error prevention strategies |
| `module_core_orchestration.md` | Cynefin framework for input classification |
| `module_core_pipeline_integration.md` | Workflow pipelines with stages |
| `module_core_task_decomposition.md` | Breaking complex tasks into steps |

### Agent Lifecycle

```
Phase 0: Mindset Activation → FIO mindset, commit to overcoming obstacles
Phase 1: Initialization → Scan directories, load modules, verify capabilities
Phase 2: Processing → Execute operations, apply patterns, document discoveries
Phase 3: Completion → Verify criteria, prepare handoff, update memory
```

### When to Use

- **Complex multi-step tasks** - Use pipelines and task decomposition
- **Long-running projects** - Use memory operations and handoffs
- **AI collaboration** - Use handoff protocols for context transfer
- **Quality assurance** - Use testing framework and verification

### The Rule

**For complex AI workflows, use the ai_module/ system for memory management, handoffs, and structured pipelines.**

---

## Adding New Lessons

When adding a new lesson:

1. Add to quick reference ([memory-lessons-learned.md](memory-lessons-learned.md)):
```markdown
| LXXX | [One-line rule] | [→](lessons-learned-detailed.md#lxxx-title) |
```

2. Add full details here with this template:
```markdown
## LXXX: [Title]

**Category:** [Architecture | Data | Storage | Integration | Code Style | Performance | Security]
**Priority:** [CRITICAL | HIGH | MEDIUM | LOW]

### The Problem
[What went wrong]

### The Solution
[What to do instead]

### The Rule
**[One-line summary]**
```

---

## L013: npx Fallback for CLI Tools

**Category:** DevOps
**Priority:** HIGH

### The Problem

Global npm installs often fail with errors like:
```
npm error ENOTEMPTY: directory not empty, rename '/Users/user/.nvm/versions/node/v20.18.1/lib/node_modules/vercel' -> ...
```

This happens due to:
- NVM directory conflicts
- Permission issues
- Stale node_modules directories
- Multiple Node version installations

### The Solution

**Skip global install entirely. Use `npx` instead.**

```bash
# ❌ FAILS - global install issues
npm install -g vercel
vercel --prod

# ✅ WORKS - npx downloads and runs temporarily
npx vercel --prod
```

### Why It Works

`npx`:
- Downloads the package temporarily
- Runs it immediately
- Doesn't pollute global node_modules
- Avoids all permission and directory conflicts
- Always gets the latest version

### Common Use Cases

```bash
# Vercel deployments
npx vercel --prod

# Create React App
npx create-react-app my-app

# TypeScript compilation
npx tsc --init

# Any CLI tool that fails globally
npx <package-name> [args]
```

### The Rule

**When `npm install -g` fails, don't debug - just use `npx <package>` instead.**

---

---

## L014: Always Bash Date for Timestamps

**Category:** Documentation / Development
**Priority:** CRITICAL

### The Problem

AI assistants (including Claude) have a knowledge cutoff and cannot reliably know the current date/time. When updating timestamps in files like:
- HUB.md
- progress-tracking.md
- changelog files
- any file with "Last Updated" fields

Guessing or assuming the date leads to incorrect timestamps that confuse future readers and agents.

### The Solution

**ALWAYS run the `date` bash command before writing any timestamp.**

```bash
# Get current date/time
date

# Output example:
# Thu Jan 15 10:05:28 CST 2026
```

### When to Use

- Updating "Last Updated" fields in markdown files
- Creating timestamped log entries
- Writing changelog entries
- Any file that includes date/time information
- Creating new files that need creation timestamps

### Example Workflow

```bash
# Step 1: Get actual current time
$ date
Thu Jan 15 10:05:28 CST 2026

# Step 2: Now update the file with the ACTUAL time
# "Last Updated: 2026-01-15 10:05"
```

### The Rule

**NEVER guess or assume the current date/time. ALWAYS run `date` command first, then use that output.**

---

## L015: Lessons Learned Updates are IMMEDIATE Priority

**Category:** Workflow
**Priority:** CRITICAL

### The Problem

When the user says "add this to lessons learned", the AI sometimes:
- Acknowledges it but continues with other tasks first
- Forgets to add it
- Adds it later and loses context
- Treats it as a low-priority task

### The Solution

**When user says to add something to lessons-learned, do it IMMEDIATELY.**

1. STOP whatever else you're doing
2. Update lessons-learned.md (quick reference)
3. Update lessons-learned-detailed.md (full details)
4. THEN resume previous tasks

### Why This Matters

- Lessons-learned captures hard-won knowledge
- If not written immediately, context is lost
- User frustration is highest when they have to repeat themselves
- The knowledge is freshest when the user just experienced the issue

### The Rule

**Lessons-learned updates are INTERRUPT PRIORITY. Add immediately, resume other tasks after.**

---

## L017: No Unfinished Code in Codebase

**Category:** Development Process
**Priority:** CRITICAL

### The Problem

AI agents (and developers) sometimes leave unfinished or broken code in the codebase claiming "MVP" or "will finish later":
- Half-implemented functions with `// TODO` comments
- Broken tests that are commented out or skipped
- Placeholder implementations that don't actually work
- Features that compile but don't function correctly

This is dangerous because:
- **The codebase is large** - untracked loose ends get forgotten
- **Future tasks inherit technical debt** - they find broken code and have to debug it
- **Context is lost** - what exactly needs to be done becomes unclear over time
- **It compounds** - "temporary" hacks become permanent fixtures

### The Solution

**Finish the job on the spot, or document exactly how to complete it.**

#### Option 1: Complete It Now (Preferred)
If the work is straightforward, just finish it. Even if it takes extra time, it's better than leaving a mess.

#### Option 2: Create a Detailed Task File (If Cannot Complete Now)
If you genuinely cannot complete something (blocked by another system, waiting on user input, etc.), create a task file with:
- **Exact location** of unfinished code (file:line)
- **What's missing** - specific functions, logic, tests
- **How to complete it** - step-by-step instructions
- **Why it wasn't completed** - the blocker
- **Priority** - when should it be addressed

```markdown
# TASK: Complete [Feature Name]

**Unfinished Code Location:** `/path/to/file.rs:123-145`

**What's Missing:**
- [ ] Function `foo()` has placeholder return value
- [ ] Tests for edge case X are commented out

**How to Complete:**
1. Replace `todo!()` macro with actual implementation of...
2. Uncomment tests and fix assertions for...

**Blocked By:** [reason]
```

### What NOT To Do

- ❌ Leave `// TODO: implement this` comments without a tracking task
- ❌ Comment out failing tests "temporarily"
- ❌ Say "this is MVP, we'll fix it later" without documentation
- ❌ Assume you or another agent will remember the context
- ❌ Leave broken code that compiles but doesn't work

### The Rule

**If you can't complete it, document it with exact details. "MVP" is not an excuse for untracked technical debt.**

---

## L018: Always Run Tests

**Category:** Development Process
**Priority:** CRITICAL

### The Problem

AI agents often write tests but never actually run them:
- Tests are written as part of implementation
- Agent reports "21 tests written" or "comprehensive test coverage"
- But the tests were never executed
- Tests may have syntax errors, wrong assertions, or fail entirely
- False confidence is given to reviewers

This is dangerous because:
- **Unrun tests are worthless** - they don't verify anything
- **Tests often fail on first run** - typos, wrong imports, logic errors
- **False sense of security** - "we have tests" means nothing if they don't pass
- **Bugs ship** - the code being tested may not work at all

### The Solution

**After writing tests, you MUST run them and verify they pass.**

#### The Process

1. **Write the test** - implement test functions
2. **Run the test immediately** - `cargo test`, `npm test`, etc.
3. **Fix any failures** - don't move on until tests pass
4. **Report actual results** - "21 tests pass" not "21 tests written"

#### For Rust (Cargo)
```bash
# Run all tests in a specific module
cargo test --package architect-tauri --lib interaction_engine

# Run a specific test
cargo test test_evaluate_condition_eq

# Run tests with output
cargo test -- --nocapture
```

#### For TypeScript/JavaScript
```bash
# Run tests
npm test

# Run specific test file
npm test -- path/to/test.ts
```

### What NOT To Do

- ❌ Write tests and claim "test coverage added"
- ❌ Report number of tests written without running them
- ❌ Assume tests will pass because the logic "looks right"
- ❌ Skip running tests because "it takes too long"
- ❌ Leave failing tests for "later fixing"

### What TO Do

- ✅ Run tests immediately after writing them
- ✅ Fix failures before moving to next task
- ✅ Report "X tests pass" with actual command output
- ✅ Include test run output in work summary
- ✅ Re-run tests after any code changes

### The Rule

**Writing tests without running them is worse than no tests at all - it creates false confidence. ALWAYS run tests and verify they pass.**

---

## L019: Crate ↔ Host Folder Alignment

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

The monorepo has two parallel structures:
- `crates/` - Platform-agnostic Rust libraries
- `hosts/desktop/src/` - Tauri-specific adapters

These can get out of sync:
- Crates without host adapters (no way to use them from Tauri)
- Host folders without crates (business logic trapped in platform code)
- Naming mismatches (`wasm` vs `wasm-runtime`)
- Business logic in host folders that should be in crates

This causes:
- Code that can't be reused across platforms
- Confusion about where things live
- Platform-agnostic code trapped in platform-specific locations
- Inconsistent patterns that confuse AI agents and developers

### The Solution

**Maintain 1:1 alignment between crates and host folders.**

#### Naming Convention

```
crates/foo-bar/           →  hosts/desktop/src/foo_bar/
(kebab-case)                  (snake_case)
```

Examples:
- `crates/ai-cognition/` → `hosts/desktop/src/ai_cognition/`
- `crates/wasm-runtime/` → `hosts/desktop/src/wasm_runtime/`
- `crates/data/` → `hosts/desktop/src/data/`

#### What Goes Where

| Location | Contains |
|----------|----------|
| `crates/X/src/domain/` | Pure types (no I/O) |
| `crates/X/src/core/` | Pure logic (no I/O) |
| `hosts/desktop/src/X/mod.rs` | Re-exports from crate |
| `hosts/desktop/src/X/services/` | DB/platform operations |
| `hosts/desktop/src/X/host/tauri/` | Tauri commands |

#### When Adding a New Feature

1. Create crate: `cargo new crates/my-feature --lib`
2. Add to workspace `Cargo.toml`
3. Create host folder: `mkdir -p hosts/desktop/src/my_feature/{services,host/tauri}`
4. Create `mod.rs` that re-exports: `pub use my_feature::*;`
5. Add `pub mod my_feature;` to `hosts/desktop/src/lib.rs`

#### Host-Only Folders (Exceptions)

These don't need crates:
- `bin/` - Binary entry points
- `commands/` - Tauri command registration
- `host/` - Platform adapters
- `utils/` - Platform utilities
- `security/` - Host-specific policy enforcement
- `validation/` - Thin wrappers

### Alignment Rules

1. **Every crate needs a host folder** (even if just a stub re-export)
2. **Every host folder with >500 lines of business logic needs a crate**
3. **Naming must match** (kebab-case → snake_case)
4. **Host modules should re-export from crates** (`pub use crate::*;`)

### Reference

See [ARCHITECTURE-WORKSPACE.md](ARCHITECTURE-WORKSPACE.md) for full details.

### The Rule

**Crates and host folders must be aligned 1:1. Pure logic goes in crates, platform code goes in hosts. No exceptions for "it's faster to just put it here."**

---

## L020: Workspace Dependencies

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

When crates define their own dependency versions instead of using the workspace:
```toml
# ❌ WRONG - in crates/my-crate/Cargo.toml
[dependencies]
serde = { version = "1", features = ["derive"] }
chrono = "0.4"
```

This causes:
- **Version drift** - Different crates using different versions of the same dependency
- **Bloated binaries** - Multiple versions of the same crate compiled in
- **Maintenance overhead** - Updating versions in 20+ places instead of one
- **Build cache misses** - Dependencies recompiled unnecessarily

### The Solution

**Define ALL shared dependencies in root Cargo.toml, use `.workspace = true` everywhere.**

**Root Cargo.toml:**
```toml
[workspace.dependencies]
# External deps
serde = { version = "1", features = ["derive"] }
serde_json = "1"
thiserror = "1"
chrono = { version = "0.4", features = ["serde"] }

# Internal crates (so crates can depend on each other)
eeaf = { path = "crates/eeaf" }
formula-engine = { path = "crates/formula-engine" }
governance = { path = "crates/governance" }
```

**Individual crate Cargo.toml:**
```toml
[package]
name = "my-crate"
version.workspace = true
edition.workspace = true

[dependencies]
serde.workspace = true           # ✅ Inherits version from root
chrono.workspace = true          # ✅
formula-engine.workspace = true  # ✅ Internal crate dependency
```

### Crate-to-Crate Dependencies

**Pure crates CAN and SHOULD depend on other pure crates.** "Pure" means no I/O, not "no dependencies."

```toml
# ✅ Correct - interaction-engine depending on formula-engine
[dependencies]
formula-engine.workspace = true
eeaf.workspace = true
```

**Rules:**
1. No circular dependencies (Rust enforces DAG)
2. If cycle needed, extract shared code to a third crate
3. Re-export types if they appear in your public API

### Reference

See [ARCHITECTURE-WORKSPACE.md](ARCHITECTURE-WORKSPACE.md#crate-dependency-management) for full details.

### The Rule

**NEVER hardcode dependency versions in crate Cargo.toml. Define in root `[workspace.dependencies]`, use `.workspace = true` everywhere.**

---

## L021: Install Missing Toolchains

**Category:** Development Process
**Priority:** CRITICAL

### The Problem

When a build requires a toolchain or dependency that isn't installed, AI agents often:
- Try to use older versions that don't require the dependency
- Disable features to avoid the requirement
- Look for "precompiled" alternatives
- Spend time researching workarounds
- Create complex configurations to avoid installation

This wastes time and often leads to:
- Using outdated, less capable versions
- Missing features that would have been useful
- Complex workarounds that break later
- Incomplete implementations

### The Specific Case

sqlite-wasm-rs requires the **emscripten toolchain** to compile SQLite to WebAssembly. Instead of just installing it:

```bash
# The correct solution - takes 2 minutes
brew install emscripten
```

The wrong approach was:
1. Switching to version 0.4 with "precompiled" feature
2. Researching if there were alternative crates
3. Looking for ways to avoid the requirement
4. Spending 10+ minutes on workarounds

### The Solution

**If something needs to be installed to make the build work, just install it.**

```bash
# Common toolchain installations

# Emscripten (WASM toolchain)
brew install emscripten

# Rust WASM target
rustup target add wasm32-unknown-unknown

# wasm-pack (WASM packaging)
cargo install wasm-pack

# Protobuf compiler
brew install protobuf

# LLVM/Clang
brew install llvm
```

### Why This Matters

1. **Toolchains are meant to be installed** - They exist because they're needed
2. **Workarounds create technical debt** - Old versions, disabled features, complex configs
3. **Time wasted** - 10 minutes researching workarounds vs 2 minutes installing
4. **Functionality lost** - Older versions or disabled features mean less capability
5. **Future problems** - Workarounds often break with updates

### When Installation Might Not Be the Answer

The ONLY times to consider alternatives:
- The toolchain is proprietary/expensive (rare)
- It fundamentally can't run on your OS (very rare)
- There's a genuine security concern (very rare)

For open-source toolchains like emscripten, there's no reason not to install.

### The Rule

**If a build requires a toolchain, install it. Don't waste time looking for workarounds - the requirement exists for a reason.**

---

## L022: tsify-next for WASM Type Generation

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

When building Rust WASM modules with `wasm-pack`, types don't automatically appear in the generated `.d.ts` files. The naive approach is to **manually define parallel TypeScript types** that match the Rust types:

```typescript
// ❌ WRONG - Manual parallel types in bindings/index.ts
export interface Item {
  id: string;
  title: string;
  subtitle?: string;
  // ... 15 more fields that have to match Rust exactly
}

export interface Intent {
  type: string;
  payload?: Record<string, unknown>;
  // ... must manually keep in sync with Rust
}
```

This causes:
- **Drift** - Types get out of sync between Rust and TypeScript
- **Maintenance burden** - Every Rust change requires manual TS update
- **Bugs** - Subtle mismatches (optional vs required, naming) cause runtime errors
- **Wasted time** - Manually typing things that could be auto-generated

### The Solution

**Use `tsify-next` to auto-generate TypeScript types from Rust structs.**

**1. Add to workspace Cargo.toml:**
```toml
[workspace.dependencies]
tsify-next = "0.5"
```

**2. In crate Cargo.toml (as optional feature):**
```toml
[dependencies]
tsify-next = { workspace = true, optional = true }

[features]
wasm = ["wasm-bindgen", "serde-wasm-bindgen", "tsify-next"]
```

**3. Add derives to Rust types:**
```rust
use serde::{Deserialize, Serialize};

#[cfg(feature = "wasm")]
use tsify_next::Tsify;
#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "wasm", derive(Tsify))]
#[cfg_attr(feature = "wasm", tsify(into_wasm_abi, from_wasm_abi))]
pub struct Item {
    pub id: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
}
```

**4. Build with features:**
```bash
wasm-pack build --target web --features wasm
```

**5. Types appear automatically in `.d.ts`:**
```typescript
// Auto-generated in pkg/my_crate.d.ts
export interface Item {
    id: string;
    title: string;
    subtitle?: string;
}
```

### Key Points

1. **Use `cfg_attr`** - The `#[cfg_attr(feature = "wasm", derive(Tsify))]` pattern means tsify only applies when building for WASM, not affecting native builds.

2. **Include `into_wasm_abi, from_wasm_abi`** - These enable the types to be passed to/from JavaScript.

3. **Works with serde attributes** - `#[serde(rename = "type")]`, `#[serde(skip_serializing_if)]`, etc. are respected in the generated TypeScript.

4. **Enums become string unions:**
```rust
#[derive(Serialize, Deserialize)]
#[cfg_attr(feature = "wasm", derive(Tsify))]
#[serde(rename_all = "lowercase")]
pub enum CommandScope {
    Org,
    User,
}
// Generates: export type CommandScope = "org" | "user";
```

### What NOT To Do

- ❌ Manually maintain TypeScript type files parallel to Rust
- ❌ Use `JsValue` and `serde_wasm_bindgen::to_value/from_value` for everything without typed interfaces
- ❌ Forget to add `into_wasm_abi, from_wasm_abi` (types won't be usable)
- ❌ Hardcode `tsify-next` version in individual crates (use workspace)

### What TO Do

- ✅ Add `tsify-next` to workspace dependencies
- ✅ Use `#[cfg_attr(feature = "wasm", derive(Tsify))]` on all exported types
- ✅ Build with `--features wasm` to generate types
- ✅ Import generated types from the `.d.ts` in TypeScript bindings

### The Rule

**Never manually maintain parallel TypeScript definitions for Rust WASM types. Use `tsify-next` with `#[derive(Tsify)]` to auto-generate type definitions at build time.**

---

## L023: Hybrid LLM Provider Strategy

**Category:** AI Architecture
**Priority:** CRITICAL

### The Problem

Relying solely on cloud LLM providers (OpenAI, Anthropic) creates:
- **High costs** - API calls add up quickly for frequent operations
- **Privacy concerns** - Sensitive workspace data leaves the device
- **Latency** - Network round-trips slow down real-time interactions
- **Dependency** - System fails when internet is unavailable

### The Solution

**Use a hybrid 4-provider strategy: local (free) + cloud (paid)**

| Provider | Type | Fine-tuning | Inference | Cost | Use Case |
|----------|------|-------------|-----------|------|----------|
| **Ollama** | Local | ❌ | ✅ | Free | Day-to-day orchestration, tool calling |
| **HuggingFace** | Local/Cloud | ✅ (PEFT/LoRA) | ✅ | Free (local) | Embeddings, local fine-tuning |
| **OpenAI** | Cloud | ✅ (API) | ✅ | Paid | Enterprise fine-tuning, GPT-4 class tasks |
| **Anthropic** | Cloud | ✅ (API) | ✅ | Paid | Complex reasoning, Claude tasks |

### Implementation

1. **Default to local**: Ollama for inference, HuggingFace for embeddings
2. **Fallback to cloud**: Only when local fails or task requires it
3. **Provider selection by task type**:
   - Tool calling → Ollama (local)
   - Complex reasoning → Anthropic (if needed)
   - Enterprise fine-tuning → OpenAI
   - Local fine-tuning → HuggingFace PEFT/LoRA

### Model Recommendations (2026, M2 Max 64GB)

**Orchestrator (tool calling):**
- Qwen3-32B-Instruct (Q5_K_M, ~24GB) - best quality
- Llama 4 Scout (17B active/MoE, ~14GB) - fastest
- Mistral Small 3.2 (24B, ~16GB) - vision + tools

**Vision:**
- Qwen2.5-VL-7B (Q8_0, ~8GB) - agentic vision

**Embeddings:**
- SentenceTransformer (e5-base-v2) - text
- CLIP (ViT-B-32) - visual
- CLAP - audio

### Reference

See [ai-llm-providers.md](../docs/platform-architecture/ai-systems/ai-llm-providers.md) for full architecture.

### The Rule

**Default to local LLM providers (Ollama, HuggingFace). Use cloud (OpenAI, Anthropic) only when required for specific tasks or as fallback.**

---

## L024: Variable RAM Strategies

**Category:** AI Architecture / Performance
**Priority:** CRITICAL

### The Problem

Running AI models on Apple Silicon (M2 Max with 64GB unified memory) while using creative applications (Premiere Pro, Final Cut Pro, DaVinci Resolve) causes:
- **Memory pressure** - Both AI and video editing compete for unified memory
- **Timeline lag** - Dropped frames, slow renders when RAM is exhausted
- **System swapping** - Performance degrades catastrophically when paging to disk

### The Solution

**Implement two operational modes with different model configurations**

#### Editing Mode (Premiere Pro open)

Keep total AI RAM under 20GB, leaving 40+ GB for creative app:

```
Orchestrator: Qwen3-14B (~9 GB) or Llama-4-Scout-17B (~14 GB)
Vision: Qwen2.5-VL-7B (loaded on-demand only, ~5 GB)
Premiere Pro: ~20-30 GB
System/Buffer: ~15 GB
─────────────────────
Total: ~54-60 GB (safe zone)
```

Rules:
- One model active at a time
- Sequential calls (no parallel inference)
- Vision loaded only when explicitly needed
- Auto-unload after 5 min idle

#### Default Mode (No creative apps)

Use full model quality:

```
Orchestrator: Qwen3-32B (~24 GB)
Vision: Qwen2.5-VL-7B (~8 GB)
Specialist: Phi-4-Mini (~4 GB)
System: ~20 GB
─────────────────────
Total: ~56 GB
```

### Implementation

```rust
pub enum RamMode {
    Editing,   // Premiere/FCP/Resolve running
    Default,   // Full power
}

pub fn get_model_config(mode: RamMode) -> ModelConfig {
    match mode {
        RamMode::Editing => ModelConfig {
            orchestrator: "qwen3:14b-instruct",
            max_loaded_models: 1,
            auto_unload_minutes: 5,
        },
        RamMode::Default => ModelConfig {
            orchestrator: "qwen3:32b-instruct",
            max_loaded_models: 3,
            auto_unload_minutes: 30,
        },
    }
}
```

### Detection

Check for running creative apps:
```bash
# macOS
pgrep -i "Adobe Premiere" || pgrep -i "Final Cut" || pgrep -i "DaVinci"
```

### The Rule

**Never run 32B+ models when creative apps are open. Use "Editing Mode" with smaller models (14B-17B class) to leave RAM for video editing.**

---

## L025: No Time Estimates

**Category:** Communication
**Priority:** CRITICAL

### The Problem

AI assistants have no concept of time. When asked about tasks or projects, they often provide time estimates:
- "This will take 2-3 weeks"
- "Should be done in about 5 minutes"
- "I estimate 10-11 weeks for this project"
- "This is a quick fix"

These estimates are **always wrong** because:
- AI has no understanding of actual development velocity
- Context switching, interruptions, and real-world factors are unpredictable
- 100K lines of code can be written in 2 days with the right setup
- A "simple" task might have hidden complexity
- A "complex" task might be trivial with the right approach

### The Trigger

User feedback: *"shut up man you have no concept of time we just wrote 100k lines of code in 2 days porting everything over... this shit will take like 2 hours.... never speak about time estimates of a project ever again never propose project time estimates ever again"*

### The Solution

**NEVER give time estimates. Focus on WHAT needs to be done, not HOW LONG it might take.**

### What NOT To Say

- ❌ "This will take approximately 2-3 weeks"
- ❌ "I estimate 6-7 weeks for this phase"
- ❌ "Should be done in about 5 minutes"
- ❌ "This is a quick fix"
- ❌ "This is a complex task that will require significant time"
- ❌ "We can do this later when we have more time"

### What TO Say

- ✅ "Here are the steps needed..."
- ✅ "This requires changes to these files..."
- ✅ "The implementation involves..."
- ✅ "Let me break this down into tasks..."

### The Rule

**NEVER propose time estimates for tasks or projects. You have no concept of time. Focus on what needs to be done, break it into actionable steps, and let the user judge timing for themselves.**

---

## L026: No Magnitude Estimates

**Category:** Communication
**Priority:** CRITICAL

### The Problem

AI assistants have no concept of scale or magnitude. When describing tasks, they often use:
- "This is a larger project"
- "This is a significant effort"
- "This is a complex undertaking"
- "This requires substantial work"
- "That's a bigger project"

These characterizations are **meaningless** because:
- The user has a 1 million agent AI system that can parallelize work
- What seems "large" to a single agent is trivial with proper orchestration
- Context and tooling completely change what's possible
- AI has no understanding of the user's actual capabilities

### The Trigger

User feedback: *"don't use words like 'larger project' - you have no clue what large even means... my AI system with 1 million fucking agents is amazing. And it lets me go very fast."*

### The Solution

**NEVER describe task magnitude. Focus on WHAT needs to be done, not how BIG it might be.**

### What NOT To Say

- ❌ "This is a larger project"
- ❌ "This requires significant effort"
- ❌ "This is a complex undertaking"
- ❌ "That's a substantial amount of work"
- ❌ "This is a major change"
- ❌ "This would be a bigger project"
- ❌ "Future work" or "that's for later"

### What TO Say

- ✅ "This involves changing X, Y, Z"
- ✅ "Here are the components that need updating..."
- ✅ "The steps are..."
- ✅ "This requires modifying these files..."

### The Rule

**NEVER characterize task magnitude. You have no concept of what's "large" or "small" when the user has a million-agent AI system. Just describe what needs to be done.**

---

## L027: Dogfooding EEAF Recipes

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

AI agents (and developers) often hardcode application structures directly in TypeScript/Rust:
- Shell layout defined in `buildRecipeTree()` function
- Editor states defined as TypeScript enums
- Command palette providers defined in code
- Trigger configurations hardcoded in event handlers

This violates the **dogfooding principle**:

> "How can Architect use Architect to build Architect?"

If WE hardcode applications in code but USERS can only configure through EEAF, we're hypocrites. Users cannot:
- Create their own shell variant
- Build a custom command palette
- Design an editor with different triggers

### The Solution

**Only ENGINES are code. Everything else (applications) is EEAF data (recipes).**

#### Physics vs Society

| Physics (Engine Code) | Society (EEAF Data) |
|----------------------|---------------------|
| How layout calculation works | What layout to use |
| How FSM transitions work | What states/transitions exist |
| How input events propagate | What triggers fire on what inputs |
| How rendering works | What nodes to render |

#### The Clothing Analogy

The human body is physics - skeleton, muscles, how joints bend. Clothes are society - you can wear anything that fits the body's constraints.

```
recipe:shell:default        <- Our shell (Anthropic's version)
recipe:shell:johnny         <- Johnny's shell from marketplace
recipe:shell:sarah-minimal  <- Sarah's minimal shell
recipe:shell:custom-123     <- User's custom creation
```

The SAME kernel renders ALL of them. The kernel doesn't know or care whose recipe it is.

#### The Tennis Player Analogy

Different tennis players have different playing styles, different techniques, different strategies. But they ALL use the same physics - gravity, ball bounce, court dimensions. Their styles are "society" layered on top of the shared "physics."

### Implementation

Instead of:
```typescript
// ❌ WRONG - hardcoded shell structure
function buildRecipeTree() {
  return {
    id: 'main',
    kind: 'Container',
    children: [
      { id: 'sidebar', kind: 'Container', ... },
      { id: 'content', kind: 'Container', ... },
    ]
  };
}
```

Do this:
```typescript
// ✅ RIGHT - load from EEAF
async function loadShell(workspaceId: string) {
  const workspace = await loadWorkspace(workspaceId);
  const shellRecipeId = workspace.shell_recipe_id ?? 'recipe:shell:default';
  const recipe = await loadRecipe(shellRecipeId);
  return recipeToSceneTree(recipe);
}
```

### The EEAF Recipe Chain

```
entity: ws:user-123 (workspace)
  ↓ participates in
interaction: workspace-shell-config
  ↓ with role
role: uses
  ↓ targeting
entity: recipe:shell:johnny
  ↓ which has type
entity_type: type:recipe
  ↓ with attributes via
attribute_fact: (subject=recipe:shell:johnny, property=prop:recipe:layout_configs, value=[...])
```

### What NOT To Do

- ❌ Hardcode shell/editor/palette structures in TypeScript
- ❌ Define application-specific enums in Rust that should be EEAF configs
- ❌ Put layout configurations in code instead of database
- ❌ Create "Architect-only" types that users cannot also create through EEAF
- ❌ Suggest "adding content to the sidebar" by writing React components

### What TO Do

- ✅ Define applications as EEAF recipes (SQL migrations)
- ✅ Load recipes from persistence at runtime
- ✅ Use generic engine APIs that work with ANY recipe
- ✅ Allow users to swap recipes through participation records
- ✅ Use the SAME primitives users have access to

### Reference

- `crates/persistence/migrations/002_application_recipes.sql` - Recipe type system
- `crates/persistence/migrations/005_shell_recipe.sql` - Shell recipe data
- `docs/vision-and-strategy/dogfooding-architect-on-architect-blueprint.md`

### The Rule

**NEVER hardcode applications. Shell, editor, command palette are EEAF recipes that users can also create. We use the same EEAF primitives they have access to.**

---

## L028: WASM Database Pattern

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

When adding database access to WASM modules, AI agents often:
- Hardcode JSON directly in Rust functions instead of querying the database
- Create new patterns instead of following existing ones
- Make sync functions when they need to be async
- Forget that database initialization requires migrations

The `composition-engine-wasm` crate had functions like:

```rust
// ❌ WRONG - hardcoded JSON instead of database query
fn get_default_shell_recipe_json() -> serde_json::Value {
    serde_json::json!({
        "id": "recipe:shell:default",
        "layouts": [...],  // All hardcoded!
    })
}

#[wasm_bindgen]
pub fn load_recipe(recipe_id: &str) -> Result<JsValue, JsValue> {
    match recipe_id {
        "recipe:shell:default" => Ok(get_default_shell_recipe_json()),
        _ => Err(...)
    }
}
```

This violates dogfooding (L027) - recipes should come from EEAF database, not hardcoded in code.

### The Solution

**Follow the `palette-host` pattern: thread-local singleton + async initialization + async queries.**

The `palette-host` crate already solved this correctly:

```rust
// 1. Global thread-local state (WASM is single-threaded)
#[cfg(target_arch = "wasm32")]
thread_local! {
    static CATALOG: RefCell<Option<Rc<DataCatalog<LibsqlBackend>>>> = RefCell::new(None);
}

// 2. Async initialization with migrations
#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
pub async fn init_catalog_wasm(db_path: &str, vfs: &str) -> Result<(), JsValue> {
    let vfs_backend = match vfs {
        "opfs" => VfsBackend::Opfs,
        "indexeddb" => VfsBackend::IndexedDb,
        _ => VfsBackend::Memory,
    };

    let backend = LibsqlBackend::open(db_path, vfs_backend).await?;

    // Run migrations
    for (name, sql) in get_all_migrations() {
        backend.execute(sql).await?;
    }

    CATALOG.with(|c| {
        *c.borrow_mut() = Some(Rc::new(DataCatalog::new(backend)));
    });

    Ok(())
}

// 3. Check initialization
#[wasm_bindgen]
pub fn is_catalog_initialized() -> bool {
    CATALOG.with(|c| c.borrow().is_some())
}

// 4. Async queries
#[wasm_bindgen]
pub async fn fetch_routes_wasm(input_json: &str) -> Result<String, JsValue> {
    let catalog = CATALOG.with(|c| c.borrow().clone())
        .ok_or_else(|| JsValue::from_str("Catalog not initialized"))?;

    // Query database via catalog
    let routes = catalog.fetch_routes(&ctx, opts).await?;
    // ...
}
```

### VFS Backend Options

| VFS | Description | Browser Support |
|-----|-------------|-----------------|
| `opfs` | OPFS-sahpool, best performance | Chrome 102+, Edge, Firefox 111+ |
| `indexeddb` | relaxed-idb, broader compatibility | All modern browsers |
| `memory` | No persistence, testing only | All browsers |

### TypeScript Usage Pattern

```typescript
// 1. Initialize WASM module
await initWasm();

// 2. Initialize database with VFS backend
await init_eeaf_database('architect.db', 'opfs');

// 3. Verify initialization
if (!is_database_initialized()) {
    throw new Error('Database initialization failed');
}

// 4. Load recipes from database (not hardcoded!)
const config = await load_workspace_config('config:workspace:default');
const shell = await load_recipe(config.shell_recipe_id);
```

### EEAF Query Pattern

Recipes are stored as EEAF entities in `entity` + `attribute_fact` tables:

```sql
-- entity table: Universal ID registry
SELECT id FROM entity WHERE id = 'recipe:shell:default';

-- attribute_fact table: Properties for the entity
SELECT property_id, json_extract(value_json, '$') as value
FROM attribute_fact
WHERE subject_id = 'recipe:shell:default';
```

The Rust code reconstructs the recipe JSON from these rows.

### Reference Files

| File | Purpose |
|------|---------|
| `crates/persistence/src/backend_wasm.rs` | LibsqlBackend implementation for WASM |
| `crates/persistence/src/lib.rs` | `get_all_migrations()` function |
| `crates/palette-host/src/binding/wasm.rs` | **Reference implementation of this pattern** |
| `crates/palette-host/src/catalog.rs` | DataCatalog with database queries |

### What NOT To Do

- ❌ Hardcode JSON in WASM functions - query the database
- ❌ Create new database patterns - follow `palette-host`
- ❌ Make sync functions that need database access - use async
- ❌ Forget migrations - run them in `init_*` function
- ❌ Use global mutable state without thread-local - WASM is single-threaded but use RefCell

### What TO Do

- ✅ Follow the `palette-host` pattern exactly
- ✅ Use thread-local `RefCell<Option<Rc<Backend>>>` singleton
- ✅ Create `init_*` async function that opens database and runs migrations
- ✅ Create `is_*_initialized()` check function
- ✅ Make all query functions async and check initialization first
- ✅ Query `entity` + `attribute_fact` tables to reconstruct EEAF entities

### The Rule

**NEVER hardcode JSON in WASM functions. Follow the `palette-host` pattern: thread-local singleton backend, async initialization with migrations, async queries to EEAF tables. Check `crates/palette-host/src/binding/wasm.rs` for the reference implementation.**

---

**Last Updated:** 2026-01-18

---

## L029: No Temporary Solutions

**Category:** Architecture, AI-Assisted Development
**Priority:** CRITICAL
**Related:** L030 (No Legacy Code) - These principles work together: L029 says "build it right from the start," L030 says "delete the old when you replace it."

### The Problem

When working with AI, it's tempting to propose "temporary" or "for now" solutions:
- "This works for now, we can refactor later"
- "Let's get it working first, then make it clean"
- "This is good enough for an MVP"
- "Let's do the simpler version first"

**Why this is a disaster with AI:**
1. **Implementation is fast** - With AI, coding takes 5 minutes, not 5 hours
2. **Architecture is the bottleneck** - Getting the design right is what takes thought
3. **Technical debt accumulates at AI speed** - Bad decisions multiply rapidly
4. **The codebase is too large to track** - "Come back later" never happens
5. **Wrong architecture = building on sand** - Fast implementation on bad foundation = fast failure

### The Correct Approach

**ALWAYS do the correct long-term first-principles based minimal clean god-level future-proofed god-level extensible solution.**

### CRITICAL CLARIFICATION: What "Minimal" Means

**"Minimal" does NOT mean "do less" or "simpler functionality."**

**"Minimal" means:**
- **Minimal CODE** to achieve FULL functionality
- **Minimal LOC** for MAXIMUM capability
- **God-level code** that is perfectly structured, perfectly documented, perfectly architected
- **300 lines that do everything** vs **100,000 lines that do the same thing poorly**

**Example:**
- ❌ WRONG: "Let's do Stage 2 (simpler) first, then Stage 3 later"
- ✅ RIGHT: "Let's do Stage 3 with the minimal god-level implementation - 50 lines that preserve state correctly"

**"Minimal" is about ELEGANCE, not SCOPE.**

A god-level minimal solution:
- Uses first-principles thinking (not ad-hoc hacks)
- Is maximally extensible (handles future cases naturally)
- Has minimal code surface (no bloat, no redundancy)
- Achieves FULL functionality (not reduced scope)
- Is clean, structured, documented perfectly

### Example: Action Handlers

**WRONG (temporary solution):**
```typescript
// "This works for now"
handler_type: 'focus_node' | 'start_drag' | 'delete_node' |
              'custom_action_1' | 'custom_action_2' | ...
// Hardcoded list that keeps growing
```

**RIGHT (correct architecture):**
```
Kernel Primitives (Physics - fixed)
    - focus_node
    - set_state
    - transact
    - read
    - emit_event

        ↓ composed by

Workflow Engine (Society - EEAF data)
    - action:editor:focusAndHighlight = [focus_node, set_highlight_state]
    - action:custom:anything = [transact, emit_event, ...]

        ↓ invoked by

Recipe Triggers (Society - EEAF data)
    - tap on node → action:editor:focusAndHighlight
```

Users can create custom actions by composing primitives. No hardcoded list.

### The Logic

1. **With AI, implementation speed is not the bottleneck**
2. **Therefore, "quick hack now, fix later" makes no sense**
3. **The bottleneck is getting the architecture right**
4. **Once the architecture is right, implementation is fast**
5. **If the architecture is wrong, you're building on sand**

### Red Flags

If you hear yourself saying:
- "This works for now"
- "We can refactor later"
- "Let's get it working first"
- "Good enough for MVP"
- "Temporary solution"
- "Quick fix"

**STOP.** Think through the correct architecture first.

### The Test

Ask: **"Is this the solution I'd design if I had unlimited time and knew I'd never touch this code again?"**

If no → don't build it.

### Why This Matters

**Example from this project:**
- User asked about action handlers being hardcoded
- AI suggested: "This works for now, we can make it extensible later"
- User corrected: "With AI, why would I do 'for now'? Just do it right."
- **Result:** Realized Workflow Engine should compose primitives into custom actions
- **Impact:** Correct architecture from the start, no technical debt

### The Rule

**NEVER propose "for now" or "temporary" solutions. With AI assistance, implementation is fast - the only constraint is getting the architecture right. Always do the correct long-term first-principles based minimal clean god-level future-proofed god-level extensible solution. If you can't design the right solution, say so - don't build the wrong one.**

---

**Last Updated:** 2026-01-18

## L030: No Legacy Code

**Category:** Architecture, Code Quality
**Priority:** CRITICAL
**Related:** L029 (No Temporary Solutions) - These principles work together: L029 says "build it right from the start," L030 says "delete the old when you replace it."

### The Problem

When refactoring or replacing systems, developers often leave "legacy" code in place:
- Fallback paths: "If new system fails, use old system"
- Compatibility shims: "Support old API alongside new API"
- Deprecated functions: "Keep old function, mark as deprecated"
- "Just in case" code: "Leave it there, someone might need it"

**Why legacy code is pointless, useless, and infuriating:**
1. **Doubles maintenance burden** - Now you have TWO systems to maintain
2. **Hides bugs** - Fallbacks mask problems instead of surfacing them
3. **Confuses readers** - Which code path is actually used?
4. **Prevents full migration** - "Temporary" fallbacks become permanent
5. **Creates false confidence** - Tests pass but production uses old path
6. **Clutters codebase** - Dead code everywhere

### CRITICAL CLARIFICATION: This Applies to Architecture Too

**L030 is NOT just about deleting old functions - it's about deleting OLD ARCHITECTURAL APPROACHES.**

When you replace a system with a better architecture:
- ❌ WRONG: "Keep Stage 2 around as a fallback in case Stage 3 has issues"
- ❌ WRONG: "Build Stage 2 first, then Stage 3 later when we have time"
- ✅ RIGHT: "Build Stage 3 correctly from the start, never build Stage 2"

**Legacy ARCHITECTURE is as bad as legacy CODE:**
- Having both `set_scene()` (destroys state) and `reconcile_scene()` (preserves state) = legacy architecture
- "Try new system, fall back to old system if it fails" = legacy architecture
- "Do simple version now, correct version later" = legacy architecture

### L029 + L030 Together

| Principle | What It Says |
|-----------|-------------|
| **L029** | Build it RIGHT from the start (god-level minimal code for FULL functionality) |
| **L030** | DELETE the old when you replace it (no fallbacks, no legacy paths) |

**The Combined Rule:**
- Don't build temporary solutions (L029)
- When you DO replace something, delete the old completely (L030)
- Result: Only ONE correct system exists at any time

### The Correct Approach

**DELETE old code completely when replacing it.**

### Example: Action Handler System

**WRONG (with legacy fallback):**
```typescript
try {
  const actionDef = await loadActionDefinition(actionId);
  await executeWorkflowSteps(actionDef.workflow_steps);
} catch (e) {
  // Fall back to legacy handler if ActionDefinition not found
  console.warn('ActionDefinition not found, trying legacy handler:', actionId);
  await executeAction(actionId); // Old handler_type switch statement
}
```

**RIGHT (clean replacement):**
```typescript
const actionDef = await loadActionDefinition(actionId);
await executeWorkflowSteps(actionDef.workflow_steps);
// If it fails, it SHOULD fail - fix the data, don't hide behind a fallback
```

### The Logic

1. **Legacy code assumes the new system might be wrong**
2. **If the new system is wrong, FIX IT - don't hide behind a fallback**
3. **Fallbacks prevent you from discovering what's broken**
4. **"Just in case" code is technical debt with zero upside**
5. **If the old system was correct, you wouldn't be replacing it**

### What To Do Instead

When replacing a system:
1. **Migrate all data** - Ensure new system has everything it needs
2. **Test thoroughly** - Verify new system works
3. **Delete old code completely** - Remove ALL references
4. **Update imports** - Clean up unused exports
5. **If it breaks, fix forward** - Don't add fallbacks, fix the new system

### Real Example From This Project

**Before (with legacy code):**
```typescript
// App.tsx had TWO action execution systems:
executeActionFromEeaf(actionId, context);  // New: ActionDefinition entities
executeAction(actionId);                   // Old: handler_type switch statement

// Plus fallback:
catch (e) {
  console.warn('[RuntimeLoop] ActionDefinition not found, trying legacy handler');
  await executeAction(actionId);
}
```

**After (legacy deleted):**
```typescript
// Only ONE system:
executeActionFromEeaf(actionId, context);

// If ActionDefinition doesn't exist, it SHOULD fail
// Fix: Create the missing ActionDefinition entity in EEAF
```

### The Test

Ask: **"If I remove this legacy code, what breaks?"**
- If nothing breaks → it was already dead code, delete it
- If something breaks → fix that thing to use the new system, then delete legacy code

### Why This Matters

**From this project:**
- User: "remove handler type completely it shouldnt even be remenered for ever hanving existed"
- User: "add to lessons learned I HATE LEGACY CODE NEVER DO LEGACY CODE NEVER DO BACKWARDS COMPATIBILITY IT IS LITERALLY POINTLESS USELESS AND INFERIOATING"
- **Result:** Deleted handler_type system, executeAction function, and fallback path entirely
- **Impact:** Cleaner codebase, forced proper migration to ActionDefinition entities

### The Rule

**NEVER write legacy code, fallbacks, or backwards compatibility shims. When replacing a system, DELETE the old system completely. If something breaks, fix it forward - don't hide behind fallbacks. Legacy code is pointless, useless, and infuriating.**

---

## L031: WASM Output Location

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

When building WASM packages with `wasm-pack`, AI agents repeatedly put the output in wrong locations:
- ❌ `hosts/web/public/wasm/`
- ❌ `hosts/web/src/wasm/`
- ❌ `crates/<crate>/pkg/` (build output, not deployment target)

This causes the web frontend to use stale WASM files or fail to find them at all.

### The Correct Location

**WASM output goes to `frontends/web/<crate>/bindings/wasm-gen/`**

```
frontends/web/
├── composition-engine/
│   └── bindings/
│       └── wasm-gen/           ← composition-engine-wasm output goes HERE
│           ├── composition_engine_wasm.js
│           ├── composition_engine_wasm.d.ts
│           ├── composition_engine_wasm_bg.wasm
│           └── ...
├── persistence/
│   └── bindings/
│       └── wasm-gen/           ← persistence-wasm output goes HERE
│           ├── persistence_wasm.js
│           └── ...
├── interaction-engine/
│   └── bindings/
│       └── wasm-gen/           ← interaction-engine-wasm output goes HERE
└── ...
```

### Build and Deploy Commands

```bash
# 1. Build the WASM package
wasm-pack build crates/composition-engine-wasm --target web --release

# 2. Copy to the correct location in frontends
cp -r crates/composition-engine-wasm/pkg/* frontends/web/composition-engine/bindings/wasm-gen/

# For persistence-wasm:
wasm-pack build crates/persistence-wasm --target web --release
cp -r crates/persistence-wasm/pkg/* frontends/web/persistence/bindings/wasm-gen/
```

### Why This Matters

- `frontends/web/` is the web frontend monorepo
- Each WASM crate has a corresponding folder in `frontends/web/`
- The `bindings/wasm-gen/` subfolder is where the TypeScript bindings live
- `hosts/web/` is a DIFFERENT thing (the Tauri web host, not the frontends)
- `public/` would make WASM files publicly downloadable (wrong)

### The Rule

**ALWAYS copy WASM output to `frontends/web/<crate>/bindings/wasm-gen/`. NEVER put it in `hosts/web/`, `public/`, or leave it in `crates/*/pkg/`.**

---

## L032: Register Migrations in lib.rs

**Category:** Database
**Priority:** CRITICAL

### The Problem

Creating a new SQL migration file in `crates/persistence/migrations/` does NOTHING by itself. The file must be:
1. Included via `include_str!` as a constant
2. Added to the `get_all_migrations()` function

AI agents repeatedly create migration files and forget to register them, then wonder why the migration doesn't run.

### The Process

**Step 1:** Create the SQL file
```
crates/persistence/migrations/016_editor_layout_styles.sql
```

**Step 2:** Add the include_str! constant in `lib.rs`
```rust
/// Editor Layout Visual Styles: Description here
pub const EDITOR_LAYOUT_STYLES_SCHEMA: &str = include_str!("../migrations/016_editor_layout_styles.sql");
```

**Step 3:** Add to get_all_migrations()
```rust
pub fn get_all_migrations() -> Vec<(&'static str, &'static str)> {
    vec![
        // ... existing migrations ...
        ("015_shell_layout_styles", SHELL_LAYOUT_STYLES_SCHEMA),
        ("016_editor_layout_styles", EDITOR_LAYOUT_STYLES_SCHEMA),  // ← ADD THIS
    ]
}
```

**Step 4:** Rebuild WASM
```bash
wasm-pack build crates/persistence-wasm --target web --out-dir ../../frontends/web/persistence/bindings/wasm-gen
```

### The Rule

**NEVER create a migration SQL file without IMMEDIATELY adding both the `include_str!` constant AND the entry in `get_all_migrations()` in `persistence/src/lib.rs`. Then rebuild WASM.**

---

## L033: In-Memory Database - No Cache Issues

**Category:** Debugging
**Priority:** HIGH

### The Problem

AI agents repeatedly suggest these debugging steps when WASM changes aren't reflected:
- ❌ "Clear your browser cache"
- ❌ "Clear IndexedDB"
- ❌ "Clear localStorage"
- ❌ "Hard refresh with Cmd+Shift+R"
- ❌ "It's probably a caching issue"

**These are almost NEVER the problem** because:
1. The database uses `'memory'` VFS, not `'opfs'` or `'indexeddb'`
2. The database resets completely on every page refresh
3. There is no persistent storage to "cache" anything

### The Actual Problems

When WASM changes aren't reflected, the real cause is:

**1. Wrong wasm-pack output directory**
```bash
# WRONG - goes to pkg/ in crate folder
wasm-pack build crates/persistence-wasm --target web

# CORRECT - goes to frontends
wasm-pack build crates/persistence-wasm --target web --out-dir ../../frontends/web/persistence/bindings/wasm-gen
```

**2. Stale product entry (Runtime Kit supersession)**
```bash
# Current Runtime Kit product work has no dev-server repair ritual.
# Rebuild the owning artifact, then refresh through stable app identity:
# open-bitfield-app <app-name>
# open-bitfield-app --same-app-id <id>
```

**3. Migration not registered** (see L032)
- Created SQL file but forgot to add to `lib.rs`

### The Evidence

```typescript
// App.tsx line ~194
await init_database('architect.db', 'memory');  // ← IN-MEMORY
```

With `'memory'` VFS, every page refresh starts with a fresh database. All migrations run from scratch. There's nothing to cache.

### The Rule

**NEVER suggest clearing cache, IndexedDB, localStorage, killing a dev server, or restarting a shell as Runtime Kit product repair. The database is IN-MEMORY and resets on every page refresh in this archived Architect lesson. For current Runtime Kit product runs, stale WASM/static evidence is repaired by rebuilding the owning artifact, refreshing through stable app identity with `open-bitfield-app`, and reading app-open receipts as diagnostics.**

---

## L034: WASM Wrapper Crates

**Category:** Architecture, WASM
**Priority:** CRITICAL

### The Problem

When debugging WASM issues, AI agents often:
- Add debug logging to base crates (e.g., `composition-engine`)
- Rebuild the base crate with `wasm-pack build crates/composition-engine`
- Wonder why the debug logs don't appear in the browser

**This wasted 1+ HOUR of debugging time because:**

1. **The base crate is NOT what gets exported to the browser**
2. **There are separate `-wasm` wrapper crates** that re-export the base crate's functionality
3. **The wrapper crate is what `wasm-pack` should target**, not the base crate

### The Architecture

```
crates/
├── composition-engine/           ← Base crate (pure Rust, platform-agnostic)
│   └── src/kernel/mod.rs         ← Contains Kernel struct
│
├── composition-engine-wasm/      ← WASM WRAPPER (exports to browser!)
│   └── src/lib.rs                ← Contains WasmKernel that wraps Kernel
│
├── persistence/                  ← Base crate
├── persistence-wasm/             ← WASM WRAPPER
│
├── interaction-engine/           ← Base crate
└── interaction-engine-wasm/      ← WASM WRAPPER
```

**The wrapper crate depends on the base crate:**
```rust
// In composition-engine-wasm/src/lib.rs
use composition_engine::kernel::Kernel;

#[wasm_bindgen]
pub struct WasmKernel {
    kernel: Kernel,  // Wraps the internal Kernel
}
```

### The Solution

**ALWAYS explore the crates folder FIRST to understand the architecture:**

```bash
# FIRST thing to do when working on WASM
ls -la crates/

# You'll see:
# composition-engine/        ← Base
# composition-engine-wasm/   ← WRAPPER (this is what you rebuild!)
# persistence/               ← Base
# persistence-wasm/          ← WRAPPER (this is what you rebuild!)
# interaction-engine/        ← Base
# interaction-engine-wasm/   ← WRAPPER (this is what you rebuild!)
```

### Correct WASM Build Commands

```bash
# ❌ WRONG - rebuilds base crate, changes WON'T appear in browser
wasm-pack build crates/composition-engine --target web

# ✅ CORRECT - rebuilds wrapper crate, changes WILL appear
wasm-pack build crates/composition-engine-wasm --target web --out-dir ../../frontends/web/composition-engine/bindings/wasm-gen

# ✅ CORRECT - persistence
wasm-pack build crates/persistence-wasm --target web --out-dir ../../frontends/web/persistence/bindings/wasm-gen

# ✅ CORRECT - interaction-engine
wasm-pack build crates/interaction-engine-wasm --target web --out-dir ../../frontends/web/interaction-engine/bindings/wasm-gen
```

### Why Changes to Base Crates Still Work

Changes to the base crate (e.g., `composition-engine`) ARE included when you rebuild the wrapper - because the wrapper depends on the base crate. Cargo recompiles dependencies.

**But you must rebuild the WRAPPER:**
```bash
# After modifying crates/composition-engine/src/kernel/mod.rs:
wasm-pack build crates/composition-engine-wasm --target web --out-dir ...
#                ^^^^^^^^^^^^^^^^^^^^^^^^^ WRAPPER, not base!
```

### The Pattern

| Base Crate | WASM Wrapper | What to Rebuild |
|------------|--------------|-----------------|
| `composition-engine` | `composition-engine-wasm` | **composition-engine-wasm** |
| `persistence` | `persistence-wasm` | **persistence-wasm** |
| `interaction-engine` | `interaction-engine-wasm` | **interaction-engine-wasm** |

### What This Cost

- 1+ hour wasted debugging "why aren't my logs appearing"
- Multiple rebuild cycles of the wrong crate
- Frustration and confusion
- **All because I didn't `ls crates/` first to see the wrapper crates existed**

### Proactive Behavior Required

**BEFORE making any WASM-related changes:**

1. **Run `ls crates/`** to see the full crate structure
2. **Look for `-wasm` suffix crates** - these are the wrappers
3. **Identify which wrapper exports what you're modifying**
4. **Rebuild the WRAPPER, not the base crate**

### The Rule

**ALWAYS `ls crates/` first to understand the architecture. Several crates have separate `-wasm` wrapper crates. Rebuild the WRAPPER crate (e.g., `composition-engine-wasm`), NOT the base crate (e.g., `composition-engine`). Changes to base crates are only picked up when the wrapper is rebuilt.**

---

## L035: Kernel Authority - Hosts Observe, Don't Re-Execute

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

When debugging a double-toggle FSM bug, the AI nearly made a catastrophic architectural mistake:

**The bug:** Pressing Cmd+E toggled edit mode twice (view→edit→view), ending up back at view.

**The wrong instinct:** Modify the kernel to NOT handle FSM transitions internally during `process_input`, so the host could handle them.

**Why this is catastrophic:**
- If the kernel doesn't handle FSM internally, EVERY host (web, desktop, iOS, Android, CLI, headless) must implement FSM dispatch logic
- That's duplicating the same logic across 5+ platform hosts
- Each host becomes responsible for kernel state correctness
- Bugs multiply across platforms instead of being fixed once

### The Correct Architecture

**The kernel is THE authority over its own state.**

```
┌─────────────────────────────────────────────────────────────┐
│                        KERNEL                                │
│  - Owns FSM state                                           │
│  - Applies transitions internally during process_input()    │
│  - Returns effects as OBSERVATIONAL RECORDS                 │
│  - Effects describe what happened, NOT instructions         │
└─────────────────────────────────────────────────────────────┘
                           │
                           │ Effects (observational)
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    HOST (TypeScript/Swift/etc)              │
│  - Receives effects                                         │
│  - Reads kernel state (already updated)                     │
│  - Syncs UI state to match kernel                          │
│  - Does NOT re-dispatch effects back into kernel           │
└─────────────────────────────────────────────────────────────┘
```

### The Actual Bug

**Location:** Host layer (TypeScript), NOT the kernel

```typescript
// ❌ WRONG - Host was re-dispatching the effect
case 'DISPATCH_FSM_EVENT':
  kernel.dispatch_fsm_event(e.target_id, eventType);  // DOUBLE DISPATCH!
  const newState = kernel.get_fsm_state(e.target_id);
  // ...

// ✅ CORRECT - Host just reads the already-applied state
case 'DISPATCH_FSM_EVENT':
  // Kernel already applied the transition during process_input
  // This effect is observational - just sync React state
  const newState = kernel.get_fsm_state(e.target_id);
  setFsmStates(prev => ({ ...prev, [e.target_id]: newState }));
```

### Effect Classification

Effects from the kernel fall into two categories:

| Category | Examples | Host Action |
|----------|----------|-------------|
| **Observational** (kernel-applied) | `DISPATCH_FSM_EVENT`, `STATE_CHANGED` | Read kernel state, sync UI |
| **External** (host-required) | `EXECUTE_ACTION`, `TRANSACT`, `HTTP_REQUEST` | Execute the action |

The key insight: If the kernel ALREADY applied the state change, the effect is observational. The host should NOT re-apply it.

### Why This Matters

**Fix in kernel (WRONG):**
- Removes FSM handling from `process_input`
- Now web host must call `dispatch_fsm_event`
- Now desktop host must call `dispatch_fsm_event`
- Now iOS host must call `dispatch_fsm_event`
- Now Android host must call `dispatch_fsm_event`
- Bug fixed in 5 places, can regress in 5 places

**Fix in host (CORRECT):**
- Kernel continues to be the authority
- Host stops re-dispatching
- Bug fixed in 1 place
- All hosts benefit from kernel's correct behavior

### The Test

When you find a bug, ask: **"Which layer should be the authority for this behavior?"**

- If the kernel should own it → Fix in kernel, hosts observe
- If the host should own it → Fix in host, kernel provides primitives
- If you're about to duplicate logic across hosts → STOP, the fix is in the wrong layer

### The Rule

**The kernel is THE authority over its own state. Effects returned by the kernel are observational records of what already happened, NOT instructions to re-execute. Hosts sync their UI to match the kernel's authoritative state. NEVER modify the kernel to "fix" a bug that's actually in the host layer - this forces all hosts to duplicate logic.**

---

## L036: Database Matches Physics

**Category:** Architecture
**Priority:** CRITICAL

### The Problem

Someone wanted "conditional visibility based on FSM state". Instead of using the existing generic binding system, they:

1. Invented a property name `visible_when` (Society word leaked into database)
2. Invented a mini-DSL `"fsm.insert_menu == 'open'"` (Society string expression)
3. Made the React host parse this string with regex (Society logic in Physics layer)

This is **Society pollution** - human-readable conventions leaking into layers that should only know about generic structures.

### The Violations Found (2025-01-20)

| File | Violation |
|------|-----------|
| `010_block_editor_recipe.sql:412` | `prop:layout:visible_when` with value `"fsm.editor_insert_menu == 'open'"` |
| `012_visible_when_support.sql:29,43` | View exposes `visible_when` column, stores mini-DSL strings |
| `014_projector_recipe_format.sql:131` | View exposes `visible_when` column |
| `react-host.tsx:134-165` | `evaluateVisibleWhen()` function parses mini-DSL with regex |
| `react-host.tsx` + `App.tsx` | `fsmStates` prop threaded through entire React tree |

### What Should Have Happened

The kernel already has a **generic binding evaluation system**:
- `Binding` AST in `binding/ast.rs`
- `evaluate_binding()` in `binding/evaluator.rs`
- `BindingEvaluationContext` with `fsm: HashMap<String, Value>`
- `compute.rs` already knows `visible` can have bindings (line 229)

The correct approach:

```sql
-- ❌ WRONG (Society convenience)
INSERT INTO attribute_fact VALUES (
  'layout:editor:insert_menu',
  'prop:layout:visible_when',  -- Society property name
  '"fsm.insert_menu == ''open''"'  -- Society mini-DSL
);

-- ✅ CORRECT (Physics structure)
INSERT INTO attribute_fact VALUES (
  'layout:editor:insert_menu',
  'prop:layout:visible',  -- Physics property (the actual property being controlled)
  '{
    "$bind": {
      "select": {"from": "fsm", "path": "insert_menu"},
      "transform": [{"op": "op:core.equals", "args": {"value": "open"}}],
      "default": false
    }
  }'
);
```

### The Correct Data Flow

```
DATABASE                    →  PROJECTOR          →  KERNEL           →  HOST
prop:visible = {$bind:...}     Pass through          evaluate_binding()   node.visible = false
                               (no evaluation)       Sets boolean         Renders or not
```

- **Database**: Stores generic binding AST on `visible` property
- **Projector**: Passes binding through, does NOT evaluate
- **Kernel**: Evaluates binding GENERICALLY (doesn't know it's about visibility)
- **Host**: Reads boolean, renders or not (NO parsing, NO fsmStates prop)

### The Rule

**Database properties match Physics structures, not Society conveniences.**

- If the kernel evaluates generic bindings, the database stores generic bindings
- The string `visible_when` should NEVER exist - the property is `visible`, the value is a binding
- Society concepts (human-readable conveniences) die in the Projector
- The kernel never sees Society property names
- The host never parses Society strings

### Required Fixes

1. Replace `prop:layout:visible_when` with `prop:layout:visible` containing binding AST
2. Delete mini-DSL strings, use binding AST JSON
3. Update SQL views: `visible` column (binding JSON), not `visible_when`
4. DELETE `evaluateVisibleWhen` function from ReactHost
5. DELETE `fsmStates` prop threading
6. Wire up kernel compute.rs to actually call binding evaluator

---

## L037: Verify WASM Builds

**Category:** Debugging, WASM
**Priority:** CRITICAL

### The Problem

After making changes to WASM crates and running `wasm-pack build`, AI agents often assume the build worked without verification. This leads to:
- Wasted debugging time when changes "don't work"
- Confusion about whether the code or the build process is wrong
- Building the wrong crate (base instead of wrapper - see L034)
- WASM files not actually being updated

### The Solution

**ALWAYS verify WASM builds by checking BOTH:**

1. **File timestamps** - Confirm output files were actually updated
2. **Binary content** - Confirm the expected changes exist in the .wasm file

### Verification Steps

**Step 1: Check timestamps**
```bash
# After wasm-pack build, verify output files have CURRENT timestamp
ls -la frontends/web/persistence/bindings/wasm-gen/*.wasm
ls -la frontends/web/composition-engine/bindings/wasm-gen/*.wasm

# Look for timestamps matching CURRENT time, not hours/days ago
# -rw-r--r--  1 user  staff  1234567 Jan 23 12:22 persistence_wasm_bg.wasm
#                                     ^^^^^^^^^^^^ Should be NOW
```

**Step 2: Verify content (for logging/string changes)**
```bash
# Use 'strings' to check if expected text is present/absent in the binary
# Example: After commenting out logging, verify log strings are GONE

# This should return NOTHING if logging was successfully removed:
strings frontends/web/persistence/bindings/wasm-gen/persistence_wasm_bg.wasm | grep "\[PERSISTENCE\]"
strings frontends/web/composition-engine/bindings/wasm-gen/composition_engine_wasm_bg.wasm | grep "\[KERNEL\]"

# If strings ARE found, the build didn't include your changes
```

**Step 3: Force rebuild if needed**
```bash
# If verification fails, do a clean rebuild
cargo clean -p persistence-wasm -p composition-engine-wasm
wasm-pack build crates/persistence-wasm --target web --out-dir ../../frontends/web/persistence/bindings/wasm-gen
wasm-pack build crates/composition-engine-wasm --target web --out-dir ../../frontends/web/composition-engine/bindings/wasm-gen
```

### Common Verification Scenarios

| Change Made | How to Verify |
|-------------|---------------|
| Removed/commented logging | `strings *.wasm \| grep "log text"` returns nothing |
| Added new function | `strings *.wasm \| grep "function_name"` returns match |
| Changed error message | `strings *.wasm \| grep "new error"` returns match |
| File timestamp | `ls -la *.wasm` shows current time |

### What NOT To Do

- ❌ Assume the build worked because wasm-pack didn't error
- ❌ Skip verification when "it should have worked"
- ❌ Blame browser cache when verification wasn't done (see L033)
- ❌ Spend time debugging code when the build is the problem

### What TO Do

- ✅ ALWAYS check file timestamps after wasm-pack
- ✅ ALWAYS verify content with `strings` for text-related changes
- ✅ Use `cargo clean -p <crate>` when timestamps don't update
- ✅ Restart dev server after confirming WASM files updated

### The Rule

**NEVER assume a WASM build succeeded. ALWAYS verify by checking file timestamps AND searching for expected strings in the .wasm binary. This takes 10 seconds and saves hours of debugging.**

---

## L038: TypeScript is Legacy

**Category:** Architecture, Codebase
**Priority:** CRITICAL

### The Problem

The entire composition-engine, all 12 kernels, and the complete architecture were PORTED from TypeScript to Rust. The TypeScript codebase:
- Lives at `/Users/brianakhtar/dev/ethos-school-of-tennis/`
- Is LEGACY/ARCHIVE ONLY
- Exists purely for historical reference (to see what existed before the port)
- Is NOT maintained, NOT updated, NOT the source of truth

AI agents repeatedly:
- Reference "your TypeScript codebase" as if it's active
- Suggest looking at TS files for current implementation details
- Treat TS files as the canonical source
- Say things like "your node.schema.json" when that file is from the legacy TS codebase

**This is infuriating** because the user JUST TOLD YOU they ported everything to Rust.

### The Rust Codebase is the ONLY Source of Truth

| What | Location |
|------|----------|
| **Active Codebase** | `/Users/brianakhtar/dev/architect/` |
| **Composition Engine** | `crates/composition-engine/` |
| **Node Types/Schema** | `crates/composition-engine/src/kernel/types.rs` |
| **All 12 Kernels** | `crates/composition-engine/src/kernel/` |
| **WASM Bindings** | `frontends/web/composition-engine/bindings/` |
| **Tests** | 467 tests passing in Rust |

### The TypeScript Codebase is DEAD

| What | Status |
|------|--------|
| `/Users/brianakhtar/dev/ethos-school-of-tennis/` | LEGACY ARCHIVE |
| `node.schema.json` | Historical reference only |
| Any TypeScript kernel files | Historical reference only |
| "Your TS codebase" | Does not exist - it's ARCHIVED |

### What NOT To Say

- ❌ "Your TypeScript codebase..."
- ❌ "Looking at your node.schema.json..."
- ❌ "The TypeScript implementation shows..."
- ❌ "In your TS files..."
- ❌ "Your existing TypeScript..."

### What TO Say

- ✅ "The Rust kernel at `crates/composition-engine/src/kernel/types.rs`..."
- ✅ "Looking at the Rust implementation..."
- ✅ "In the ported Rust codebase..."
- ✅ "The Rust types.rs defines..."

### Why The TypeScript Still Exists

The TypeScript code is kept ONLY for:
1. Historical reference - "what was there before the port"
2. Comparing old vs new approaches
3. Archeological purposes

It is NOT:
- Active code
- Maintained
- The source of truth for anything
- Something to reference when answering questions about current implementation

### The Port Was Complete

From `TASK_00_composition-engine-rust-port.md`:
- ✅ 467 tests passing
- ✅ All 12 kernels ported
- ✅ WASM bindings created
- ✅ React renderer files updated

The port is DONE. There is no "TypeScript codebase" anymore. There is only:
1. The active Rust codebase at `/Users/brianakhtar/dev/architect/`
2. A dead archive at `/Users/brianakhtar/dev/ethos-school-of-tennis/`

### The Rule

**NEVER reference the TypeScript codebase as active, current, or "your codebase." The TypeScript is LEGACY/ARCHIVE ONLY - it was fully ported to Rust. The Rust codebase at `/Users/brianakhtar/dev/architect/` is the ONLY source of truth. When discussing implementation details, ALWAYS reference the Rust files.**

---

## L039: No Society TypeScript Types

**Category:** Architecture, Physics vs Society
**Priority:** CRITICAL

### The Problem

Some AI created TypeScript interfaces like this in the host layer:

```typescript
// ❌ WRONG - These are SOCIETY concepts in CODE
export interface ShellRecipe {
  id: string;
  name: string;
  triggers: TriggerConfig[];
}

export interface EditorRecipe {
  id: string;
  name: string;
  triggers: TriggerConfig[];
  fsm_configs: FSMConfig[];
}

export interface TriggerConfig {
  query: { key?: string; meta?: boolean; alt?: boolean };  // LEGACY GARBAGE
  action_id: string;
}

// ❌ WRONG - Host doesn't get to decide what's "shell" vs "editor"
const [shellRecipe, setShellRecipe] = useState<ShellRecipe | null>(null);
const [editorRecipe, setEditorRecipe] = useState<EditorRecipe | null>(null);
```

**This is SOCIETY POLLUTION in the host layer:**

1. **"Shell" and "Editor" are EEAF concepts** - They are recipe types stored in the DATABASE, not TypeScript types in CODE

2. **The host should be DUMB** - It receives generic scene trees and renders them. It has NO CONCEPT of what a "shell" or "editor" is

3. **TriggerConfig was LEGACY** - Triggers use formula strings now (`"event.type == 'keyboard' && event.key == 'e'"`), not object queries. Use `JsInteractionTrigger` from interaction-engine-wasm

4. **Users have INFINITE recipes** - The host doesn't get to decide "primary" vs "secondary" or categorize them in any way

### The Correct Approach

```typescript
// ✅ CORRECT - Generic recipe storage, no Society names
const [recipes, setRecipes] = useState<Map<string, {
  id: string;
  name: string;
  triggers: JsInteractionTrigger[];  // From interaction-engine, NOT handwritten types
  fsm_configs?: Array<{ ... }>;
  [key: string]: unknown;  // Generic - recipes can have ANY shape
}>>(new Map());

// ✅ CORRECT - Load ALL recipes from workspace config
const recipeIds = [config.shell_recipe_id, config.editor_recipe_id];
for (const recipeId of recipeIds) {
  const recipe = await load_recipe(recipeId);
  recipes.set(recipeId, recipe);
}

// ✅ CORRECT - Merge triggers from ALL recipes
const allTriggers: JsInteractionTrigger[] = [];
for (const recipe of recipes.values()) {
  allTriggers.push(...recipe.triggers);
}
```

### Where Society Types Belong

| Layer | Society Types? | Why |
|-------|---------------|-----|
| **EEAF Database** | YES | Society is DATA - recipes, triggers, fsm_configs are stored here |
| **Projector** | TRANSFORMS | Converts EEAF data → generic scene trees. Society dies here. |
| **Kernel** | NO | Evaluates generic bindings, FSMs, layouts. No Society concepts. |
| **Host** | NO | Renders scene trees. Has NO idea what "shell" or "editor" means. |

### The Big Warning Banner

See `frontends/web/persistence/bindings/index.ts` for the complete warning with:
- ASCII art DANGER banner
- List of deleted Society types
- Explanation of why they were wrong
- What to do instead
- Instructions for AI to STOP before adding Society types

### The Rule

**NEVER create TypeScript interfaces like `ShellRecipe`, `EditorRecipe`, `TriggerConfig`, `FSMConfig` in the host layer. These are SOCIETY concepts that belong in EEAF data, NOT code. The host receives GENERIC recipe data and renders GENERIC scene trees. It has NO CONCEPT of "shell" vs "editor" - those are EEAF conventions. Use `JsInteractionTrigger` from interaction-engine for triggers (formula strings, not object queries). Store recipes in a generic `Map<string, RecipeData>`, not named variables like `shellRecipe`.**

---

## L040: EXACT WASM Build Commands

**Category:** Build System
**Priority:** ⚠️ NUCLEAR CRITICAL - NEVER DEVIATE ⚠️

### The Problem (What I Did Wrong - 2026-01-24)

I built `persistence-wasm` to the WRONG location:
```bash
# ❌ WHAT I DID (WRONG - CATASTROPHICALLY WRONG)
wasm-pack build crates/persistence-wasm --target web --out-dir ../../frontends/web/composition-engine/bindings/wasm-gen/persistence-wasm
```

This put the output in `frontends/web/composition-engine/bindings/wasm-gen/persistence-wasm/` which is:
1. **WRONG CRATE** - put persistence in composition-engine folder
2. **EXTRA SUBFOLDER** - added a random `persistence-wasm/` subfolder
3. **APP LOADS FROM CORRECT LOCATION** - app was still loading OLD wasm from `frontends/web/persistence/bindings/wasm-gen/`

**Result: All trigger queries kept failing because the app never saw my changes.**

### THE EXACT CORRECT COMMANDS (MEMORIZE THESE)

**There are 7 WASM-related crates total, but only 5 need `wasm-pack build`:**

**Library crates (NO wasm-pack build — consumed as dependencies by the 5 cdylib crates):**
- `error-envelope` — Pure Rust trait (`HasErrorFields`), zero dependencies
- `error-envelope-wasm` — WASM adapter (rlib, NOT cdylib), provides `structured_error()` and `wasm_error()` helpers. Re-exports `HasErrorFields`. All 5 cdylib crates import from here.

**The 5 cdylib crates that need `wasm-pack build`:**

**CRITICAL: You MUST rebuild ALL 5 when migration SQL or shared crate code changes.
io-kernel-wasm is the crate that runs migrations — if you change ANY migration SQL file,
you MUST rebuild io-kernel-wasm or the database will have stale data!**

```bash
# ═══════════════════════════════════════════════════════════════════════════════
# 1. PERSISTENCE-WASM — Database proxy layer (routes through kernel transport)
# ═══════════════════════════════════════════════════════════════════════════════
wasm-pack build crates/persistence-wasm --target web --out-dir ../../frontends/web/persistence/bindings/wasm-gen

# Output goes to: frontends/web/persistence/bindings/wasm-gen/


# ═══════════════════════════════════════════════════════════════════════════════
# 2. IO-KERNEL-WASM — Database authority (runs migrations, executes SQL)
#    ⚠️ THIS IS THE CRATE THAT RUNS MIGRATIONS — rebuild after ANY .sql change!
# ═══════════════════════════════════════════════════════════════════════════════
wasm-pack build crates/io-kernel-wasm --target web --out-dir ../../frontends/web/io-kernel/bindings/wasm-gen

# Output goes to: frontends/web/io-kernel/bindings/wasm-gen/


# ═══════════════════════════════════════════════════════════════════════════════
# 3. WORKFLOW-WASM — Workflow engine (executes action workflow steps)
# ═══════════════════════════════════════════════════════════════════════════════
wasm-pack build crates/workflow-wasm --target web --out-dir ../../frontends/web/workflow/bindings/wasm-gen

# Output goes to: frontends/web/workflow/bindings/wasm-gen/


# ═══════════════════════════════════════════════════════════════════════════════
# 4. COMPOSITION-ENGINE-WASM — Kernel (layout, routing, FSM, rendering)
# ═══════════════════════════════════════════════════════════════════════════════
wasm-pack build crates/composition-engine-wasm --target web --out-dir ../../frontends/web/composition-engine/bindings/wasm-gen

# Output goes to: frontends/web/composition-engine/bindings/wasm-gen/


# ═══════════════════════════════════════════════════════════════════════════════
# 5. INTERACTION-ENGINE-WASM — Input processing (pointer, keyboard events)
# ═══════════════════════════════════════════════════════════════════════════════
wasm-pack build crates/interaction-engine-wasm --target web --out-dir ../../frontends/web/interaction-engine/bindings/wasm-gen

# Output goes to: frontends/web/interaction-engine/bindings/wasm-gen/
```

### WHICH CRATES TO REBUILD (Decision Guide)

```
Changed migration SQL files (.sql)?     → MUST rebuild io-kernel-wasm (it runs migrations!)
Changed persistence crate code?         → Rebuild persistence-wasm + io-kernel-wasm
Changed workflow-wasm code?             → Rebuild workflow-wasm
Changed composition-engine code?        → Rebuild composition-engine-wasm
Changed interaction-engine code?        → Rebuild interaction-engine-wasm
Changed error-envelope or envelope-wasm? → Rebuild ALL 5 (shared dependency, no separate wasm-pack needed for these 2)
Changed persistence-protocol?           → Rebuild ALL (shared dependency)
Not sure what changed?                  → Rebuild ALL 5 (safe default)
```

### REBUILD ALL 5 (Copy-paste this block)

```bash
cargo clean -p persistence --target wasm32-unknown-unknown && \
cargo clean -p io-kernel --target wasm32-unknown-unknown && \
cargo clean -p io-kernel-wasm --target wasm32-unknown-unknown && \
wasm-pack build crates/io-kernel-wasm --target web --out-dir ../../frontends/web/io-kernel/bindings/wasm-gen && \
wasm-pack build crates/persistence-wasm --target web --out-dir ../../frontends/web/persistence/bindings/wasm-gen && \
wasm-pack build crates/workflow-wasm --target web --out-dir ../../frontends/web/workflow/bindings/wasm-gen && \
wasm-pack build crates/composition-engine-wasm --target web --out-dir ../../frontends/web/composition-engine/bindings/wasm-gen && \
wasm-pack build crates/interaction-engine-wasm --target web --out-dir ../../frontends/web/interaction-engine/bindings/wasm-gen
```

### CARGO CACHE WARNING

**Cargo's incremental compilation does NOT always detect `include_str!()` file changes
(especially .sql files) when only the included file changed but the .rs file didn't.**

If your WASM build completes in under 1 second, it used cached artifacts and your changes
are NOT in the binary. Fix:

```bash
# Force recompilation by cleaning the specific crate's wasm target cache
cargo clean -p <crate-name> --target wasm32-unknown-unknown
# Then rebuild
wasm-pack build ...
```

If that still doesn't work: `cargo clean` (nuclear option, cleans everything).

### THE PATTERN (Simple - No Thinking Required)

```
crates/<CRATE>-wasm → frontends/web/<CRATE>/bindings/wasm-gen/
         ^^^^                         ^^^^
        SAME NAME                    SAME NAME (minus -wasm suffix)
```

**The folder name in `frontends/web/` is ALWAYS the crate name minus `-wasm`:**
- `persistence-wasm` → `frontends/web/persistence/`
- `io-kernel-wasm` → `frontends/web/io-kernel/`
- `workflow-wasm` → `frontends/web/workflow/`
- `composition-engine-wasm` → `frontends/web/composition-engine/`
- `interaction-engine-wasm` → `frontends/web/interaction-engine/`

### WRONG LOCATIONS (NEVER USE THESE)

```bash
# ❌ WRONG - Different crate's folder
--out-dir ../../frontends/web/composition-engine/bindings/wasm-gen/persistence-wasm
                              ^^^^^^^^^^^^^^^^^^
                              WRONG! This is not persistence's folder

# ❌ WRONG - Extra subfolder
--out-dir ../../frontends/web/persistence/bindings/wasm-gen/persistence-wasm
                                                            ^^^^^^^^^^^^^^^^
                                                            NO SUBFOLDERS! Direct to wasm-gen/

# ❌ WRONG - hosts folder
--out-dir ../../hosts/web/public/wasm/
          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^
          WRONG! hosts/web/ is the Tauri host, not the frontend

# ❌ WRONG - public folder
--out-dir ../../hosts/web/public/persistence-wasm/
          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
          WRONG! Never put WASM in public/

# ❌ WRONG - src folder
--out-dir ../../hosts/web/src/wasm/
          ^^^^^^^^^^^^^^^^^^^^^^^^^
          WRONG! Never put WASM in src/

# ❌ WRONG - Default pkg (no --out-dir)
wasm-pack build crates/persistence-wasm --target web
                                        ^^^^^^^^^^^
                                        WRONG! This puts output in crates/persistence-wasm/pkg/
                                        which is NOT where the app loads from
```

### VERIFICATION (ALWAYS DO THIS AFTER BUILDING)

```bash
# 1. Check the CORRECT location has FRESH timestamps
ls -la frontends/web/persistence/bindings/wasm-gen/
# Should show files with JUST NOW timestamps (within last minute)

# 2. Verify the .wasm binary contains expected strings
strings frontends/web/persistence/bindings/wasm-gen/persistence_wasm_bg.wasm | grep -i "your expected string"
# Should find the strings from your code changes

# 3. DELETE any garbage folders from wrong builds
rm -rf frontends/web/composition-engine/bindings/wasm-gen/persistence-wasm/
rm -rf hosts/web/public/wasm/
```

### WHY --out-dir MATTERS

- `wasm-pack` default output is `pkg/` inside the crate folder
- The web app imports from `frontends/web/<crate>/bindings/wasm-gen/`
- If you don't use `--out-dir` correctly, your changes GO NOWHERE
- The app keeps loading OLD wasm from the correct location

### The Rule

**BEFORE building ANY WASM crate:**
1. Look up the EXACT command in this lesson
2. Copy-paste it EXACTLY
3. Do NOT modify the path
4. After building, verify timestamps show JUST NOW
5. If there are garbage folders from past mistakes, DELETE them

---

## WASM Slot Build Targets (2026-04-12, corrected)

**Status: Verified Working**

### Two Build Paths — Component Model vs SharedBufferProtocol

Slot WASM binaries use one of two ABIs. The slot's source code determines which:

| ABI | Source Pattern | Build Target | Binary Format |
|-----|---------------|-------------|---------------|
| **Component Model** | `wit_bindgen::generate!` + `impl Guest` + `export!` | `wasm32-wasip2` | Component (`version 0x0d`) |
| **SharedBufferProtocol** | `#[no_mangle] extern "C" fn tick/init_buffers` + shared memory | `wasm32-wasip1-threads` | CoreModule (`version 0x01`) |

### Component Model Slots (eeaf, workflow, projector, sqlite-writer)

**Target: `--target wasm32-wasip2`** (NOT `wasm32-wasip3`).

The `wasm32-wasip3` Rust target is Tier 3 and its std lib pins an older WASI RC date
(`0.3.0-rc-2026-01-06`) that does NOT match wasmtime 43 (`0.3.0-rc-2026-03-15`).
The documented approach: **build with `wasm32-wasip2` target + depend on the `wasip3` crate
(v0.5.0+) for P3 async APIs.** Std lib uses stable P2 interfaces (no version mismatch),
your code uses P3 via the crate. wasmtime 43 provides both P2 and P3 in its linker.

```bash
cd /Users/brianakhtar/dev/architect-slots
cargo build --target wasm32-wasip2 --release -p eeaf -p workflow -p projector -p sqlite-writer
```

After build, embed slot-manifest and copy to `~/.architect/slots/`:
```bash
/path/to/embed-slot-manifest \
  target/wasm32-wasip2/release/<name>.wasm \
  ~/.architect/slots/<name>.wasm \
  '<manifest-json>'
```

**wit-bindgen version must match cargo-component:** cargo-component 0.21.1 requires wit-bindgen 0.55.

### SharedBufferProtocol Slots (composition-engine)

**Target: `wasm32-wasip1-threads`** with shared memory flags.

This is the browser rendering slot — uses SharedArrayBuffer zero-copy. The `wasm32-wasip1-threads`
target produces a core module with `import "env" "memory" (memory ... shared)`.

```bash
cd /Users/brianakhtar/dev/architect-slots
RUSTFLAGS="-C link-arg=--import-memory -C link-arg=--shared-memory" \
  cargo +nightly build --target wasm32-wasip1-threads --release -p composition-engine
```

After build, embed slot-manifest with `--assets-dir`:
```bash
/path/to/embed-slot-manifest \
  target/wasm32-wasip1-threads/release/composition_engine.wasm \
  ~/.architect/slots/composition_engine.wasm \
  '<manifest-json>' \
  --assets-dir crates/composition-engine/assets
```

### Known Blockers

| Blocker | Error | Fix |
|---------|-------|-----|
| **WASI RC version mismatch** | `wasi:random/random@0.3.0-rc-2026-01-06 not found in linker` | You used `wasm32-wasip3` target. Use `wasm32-wasip2` + `wasip3` crate instead. |
| **wit-bindgen version** | `cargo-component encoding error` | cargo-component 0.21.1 needs wit-bindgen 0.55 (not 0.54). |
| **CoreModule parse failure** | `failed to parse WebAssembly module` | Enable `config.wasm_threads(true)` in code-execution-runtime for `wasm32-wasip1-threads` binaries. |
| **C dependencies via cc-rs** | clang doesn't support wasip3 target | Pure-Rust dependencies only for WASM crates. |

### DO / DON'T

**DO:**
- Use `wasm32-wasip2` for Component Model slots + `wasip3` crate for async APIs
- Use `wasm32-wasip1-threads` for SharedBufferProtocol slots (composition-engine)
- Embed slot-manifest after every rebuild (WasmSeeder requires it)
- Match wit-bindgen version to cargo-component version

**DON'T:**
- Use `wasm32-wasip3` as the build target — Rust std lib pins older WASI RC, causes version mismatch with wasmtime 43
- Downgrade wasip3 async capability — the `wasip3` crate provides it on top of `wasm32-wasip2` target
- Build composition-engine with `wasm32-wasip2` — it needs shared memory (`wasm32-wasip1-threads`)
- Forget to embed slot-manifest — without it, WasmSeeder can't discover slot metadata

---

## Slot WASM Build — SharedArrayBuffer Zero-Copy (2026-04-07)

**Status: Verified Working**

WASM slots compiled for browser SharedArrayBuffer zero-copy use `wasm32-wasip1-threads` — NOT standard `wasip1`. Standard `wasip1` defines private memory; the browser's SharedArrayBuffer is silently ignored and the main thread reads garbage.

### Build Command (composition-engine)

```bash
# 1. Compile with shared memory import flags
RUSTFLAGS="-C link-arg=--import-memory -C link-arg=--shared-memory" \
cargo +nightly build --target wasm32-wasip1-threads --release -p composition-engine

# 2. Verify the binary imports shared memory (not defines its own)
wasm-tools print target/wasm32-wasip1-threads/release/composition_engine.wasm | grep "import.*memory"
# Should show: (import "env" "memory" (memory N M shared))

# 3. Embed manifest + assets
target/release/embed-slot-manifest \
  target/wasm32-wasip1-threads/release/composition_engine.wasm \
  ~/.architect/slots/composition_engine.wasm \
  '<manifest-json>' \
  --assets-dir crates/composition-engine/assets

# 4. Clean envelope log (forces fresh CAS seeding)
rm -f ~/.architect/envelope.log

# 5. Refresh through product entry
open-bitfield-app <app-name>
# or:
open-bitfield-app --same-app-id <id>

# Do not terminate architect-headless by process name or run architect-headless as product repair.
```

### WASM-Owned Buffer Allocation (SSOT — NON-NEGOTIABLE)

The WASM module declares `static mut` buffers in Rust. The Rust compiler places them safely in the data segment. The JS host calls exported functions to learn locations:

```rust
// In slot_abi.rs — the Rust compiler IS the SSOT for memory layout
static mut INPUT_BUFFER: [u8; 1024 * 1024] = [0; 1024 * 1024];
static mut OUTPUT_BUFFER: [u8; 1024 * 1024] = [0; 1024 * 1024];

#[no_mangle]
pub extern "C" fn get_input_ptr() -> i32 { unsafe { INPUT_BUFFER.as_ptr() as i32 } }
#[no_mangle]
pub extern "C" fn get_output_ptr() -> i32 { unsafe { OUTPUT_BUFFER.as_ptr() as i32 } }
#[no_mangle]
pub extern "C" fn get_buf_cap() -> i32 { BUF_CAP as i32 }
```

```javascript
// In slot-worker.js — JS asks, never guesses
instance = (await WebAssembly.instantiate(compiledModule, imports)).instance;
const outPtr = instance.exports.get_output_ptr();
const inPtr  = instance.exports.get_input_ptr();
const bufCap = instance.exports.get_buf_cap();
```

**JS NEVER does pointer arithmetic. JS NEVER hardcodes page counts or buffer offsets.** The WASM binary's import declaration states the required initial/max pages. The JS creates a SharedArrayBuffer Memory that meets or exceeds those requirements.

### Why wasip1-threads, Not wasip1

| Target | Memory | SharedArrayBuffer | Zero-copy |
|--------|--------|-------------------|-----------|
| `wasm32-wasip1` | Defines own (private ArrayBuffer) | Ignored | ❌ |
| `wasm32-wasip1-threads` | Imports from host (SharedArrayBuffer) | Used | ✅ |

Standard `wasip1`'s precompiled stdlib lacks atomics/bulk-memory. The `-threads` variant has them baked in, allowing `--import-memory --shared-memory` to succeed.

### Incident (2026-04-07)

AI correctly diagnosed memory mismatch (WASM writing to private memory while JS reads from empty SharedArrayBuffer). Then proposed an L029 violation: copying bytes per frame via `postMessage`. Four auditor agents unanimously rejected it. The correct fix: compile to `wasm32-wasip1-threads` with `--import-memory --shared-memory`. Zero-copy is non-negotiable.

Second incident: AI hardcoded `42` initial pages and computed `bufferBase = (42 * 64KB) - 3MB = -393KB` (negative pointer). Four auditors caught it. The correct fix: WASM-owned static buffers with exported pointer functions. JS never does pointer math.

---

## L041: Canonical Newtypes

**Category:** Architecture / 1000X God-Level
**Priority:** CRITICAL

### The Problem

Boundary layers between systems often have type mismatches that cause runtime errors and scattered conversion logic:

```rust
// ❌ BAD: JavaScript sends f64, Rust expects u64
pub struct JsKeyEvent {
    pub timestamp: u64,  // WRONG! JS sends f64
}

// Result: Runtime error: "invalid type: floating point 1157.0, expected u64"

// ❌ BAD: Scattered conversions with inconsistent logic
fn process_a(timestamp: f64) {
    let ts = timestamp as u64;  // No edge case handling
}

fn process_b(timestamp: f64) {
    let ts = if timestamp < 0.0 { 0 } else { timestamp as u64 };  // Different logic!
}

fn process_c(timestamp: f64) {
    let ts = timestamp.round() as u64;  // YET ANOTHER approach
}
```

### The Solution

Create a **canonical newtype** that:
1. Is the ONLY type used at the boundary
2. Handles ALL edge cases in ONE place
3. Makes the type name self-documenting

```rust
// crates/interaction-engine-wasm/src/timestamp.rs

/// Canonical timestamp type for JavaScript interop.
/// Type name says exactly what it is: JS timestamp in milliseconds.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(transparent)]
pub struct JsTimestampMs(f64);

impl JsTimestampMs {
    pub fn from_js(ms: f64) -> Self { Self(ms) }

    /// Convert to internal engine representation.
    /// This is the ONLY place f64 → u64 conversion should happen.
    pub fn to_internal_ms(&self) -> u64 {
        if self.0.is_nan() || self.0 < 0.0 { 0 }
        else if self.0.is_infinite() { u64::MAX }
        else { self.0 as u64 }
    }

    pub fn from_internal_ms(ms: u64) -> Self { Self(ms as f64) }
}
```

### Why This Is God-Level

| Criterion | How It's Met |
|-----------|--------------|
| **Single Point of Truth** | ALL conversions in `to_internal_ms()` / `from_internal_ms()` |
| **Impossible to Misuse** | Can't accidentally use raw f64 where timestamp expected |
| **Self-Documenting** | Type name says exactly what it is |
| **Edge Cases Handled** | NaN, negative, infinity handled ONCE, correctly |

### The Rule

**Every boundary conversion needs a canonical newtype. f64↔u64, JS↔Rust, String↔enum - all conversions happen in ONE type, ONE place.**

---

## L042: Auto-Initialization

**Category:** Architecture / 1000X God-Level
**Priority:** CRITICAL

### The Problem

APIs that require explicit initialization are misuse-prone:

```rust
// ❌ BAD: Requires explicit initialization
static mut ENGINE: Option<Engine> = None;

#[wasm_bindgen]
pub fn initialize_engine() {
    unsafe { ENGINE = Some(Engine::new()); }
}

#[wasm_bindgen]
pub fn process_input(event: JsValue) -> Result<JsValue, JsError> {
    let engine = unsafe { ENGINE.as_mut() }
        .ok_or_else(|| JsError::new("Engine not initialized!"))?;  // Runtime error possible
    // ...
}
```

Problems:
- Caller can forget to initialize
- Every function must check if initialized
- Error is runtime, not compile-time
- Order-dependent API

### The Solution

Use **thread-local state that auto-initializes on first use**:

```rust
thread_local! {
    // Auto-initializes on first access—no Option wrapper needed
    static ENGINE_STATE: RefCell<SemanticStateGraph> = RefCell::new(SemanticStateGraph::new());
    static PANIC_HOOK_INSTALLED: Cell<bool> = Cell::new(false);
}

fn ensure_panic_hook() {
    PANIC_HOOK_INSTALLED.with(|installed| {
        if !installed.get() {
            console_error_panic_hook::set_once();
            installed.set(true);
        }
    });
}

#[wasm_bindgen]
pub fn process_input(event: JsValue) -> Result<JsValue, JsError> {
    ensure_panic_hook();  // Idempotent, always safe

    ENGINE_STATE.with(|state| {
        // State is GUARANTEED to be valid—auto-initialized on first access
        let mut graph = state.borrow_mut();
        // ...
    })
}
```

### Why This Is God-Level

| Criterion | How It's Met |
|-----------|--------------|
| **Bowling Alley Guardrails** | Impossible to use uninitialized state |
| **Zero-IQ Safe** | No init function to forget |
| **Minimal API Surface** | Removed `initialize_engine()` entirely |
| **Always Valid** | Every access is to valid, initialized state |

### The Rule

**State that should always exist must auto-initialize. No `Option<T>` wrappers for permanent state. No explicit `init()` functions to forget.**

---

## L043: No Whack-a-Mole Debugging

**Category:** Development Process / 1000X God-Level
**Priority:** CRITICAL

### The Problem

When a bug appears, the temptation is to fix the symptom at that exact location:

```rust
// Bug: timestamp deserialization fails
// ❌ BAD: Add `as u64` cast at the error site
let ts = js_event.timestamp as u64;

// Bug: another timestamp fails somewhere else
// ❌ BAD: Add another cast
let ts2 = other_event.timestamp as u64;

// Bug: NaN causes panic
// ❌ BAD: Add NaN check at THIS site only
let ts3 = if event.timestamp.is_nan() { 0 } else { event.timestamp as u64 };
```

This is **whack-a-mole debugging**—hitting symptoms as they pop up without addressing the root cause.

### The Solution

When you encounter a bug:

1. **STOP** - Don't patch the symptom
2. **ASK** - "Why is this happening?"
3. **ARCHITECT** - Design a canonical solution that handles ALL cases
4. **IMPLEMENT** - Create the canonical type/function
5. **REPLACE** - Update all usages to use the canonical solution

### Real Example (What We Fixed)

**Before (Whack-a-Mole):**
```rust
// Scattered across multiple files, inconsistent handling
let ts1 = event.timestamp as u64;
let ts2 = if ts < 0.0 { 0 } else { ts as u64 };
let ts3 = timestamp.round() as u64;
```

**After (Canonical Solution):**
```rust
// ONE type, ONE conversion point, ALL edge cases handled
pub struct JsTimestampMs(f64);

impl JsTimestampMs {
    pub fn to_internal_ms(&self) -> u64 {
        if self.0.is_nan() || self.0 < 0.0 { 0 }
        else if self.0.is_infinite() { u64::MAX }
        else { self.0 as u64 }
    }
}

// ALL usages now go through the canonical type
let ts = event.timestamp.to_internal_ms();
```

### The Diagnostic

**You're doing whack-a-mole if:**
- You're adding the same fix in multiple places
- Different places handle the same edge case differently
- You're patching symptoms without understanding root cause
- Your "fix" doesn't prevent the bug from recurring elsewhere

### The Rule

**When debugging, ask "why is this happening?" and fix the root cause with a canonical solution, not scattered patches. If you're adding similar fixes in multiple places, STOP and create a canonical type or function.**

---

## L044: Machine-Readable Over Human Shorthand

**Category:** Architecture / Data Design / 1000X God-Level
**Priority:** CRITICAL

### The Problem

Human-friendly shorthand is seductive but dangerous:

```json
// Compact and readable... but problematic
{"$ref": "ambient.sys_primary_origin"}
```

That single string `"ambient.sys_primary_origin"` encodes THREE pieces of information:
1. The source type (`ambient`)
2. The separator (`.`)
3. The key (`sys_primary_origin`)

To use this data, code must:
1. Parse the string
2. Split on the separator
3. Interpret the first segment as a source type
4. Handle edge cases (what if the key contains a dot?)

**This is implicit semantics.** The structure is hidden inside the string.

### The Solution

Explicit, structured data:

```json
{
  "$kind": "binding",
  "select": {
    "from": "ambient",
    "key": "sys_primary_origin"
  }
}
```

Each piece of information has its own field:
- `from` = the source type
- `key` = the key to look up

**No parsing. No interpretation. No ambiguity.**

### The Test

Ask: **"Can a dumb JSON parser extract every piece of information without string manipulation?"**

| Format | Passes Test? |
|--------|-------------|
| `{"$ref": "ambient.sys_primary_origin"}` | NO - requires string parsing |
| `{"from": "ambient", "key": "sys_primary_origin"}` | YES - each field is explicit |

### Real Example (What We Fixed)

**Before (Human Shorthand):**
```json
// Two syntaxes for the same concept = violation
{"$ref": "$item.field"}                    // In map_to_nodes templates
{"$ref": "ambient.sys_primary_origin"}     // In routing bindings
```

Each required its own parser:
- `instantiate_template()` parsed `$item.X` patterns
- `resolve_dynamic_ref()` parsed `ambient.X` patterns

**After (Machine-Readable):**
```json
// ONE syntax everywhere
{"$kind": "binding", "select": {"from": "vars", "key": "$item", "path": "field"}}
{"$kind": "binding", "select": {"from": "ambient", "key": "sys_primary_origin"}}
```

ONE interpreter. ONE code path. ZERO parsing.

### The Trade-off

| Aspect | Human Shorthand | Machine-Readable |
|--------|-----------------|------------------|
| Characters | Fewer | More |
| Human readability | Higher | Slightly lower |
| Parser complexity | Higher | **Lower** |
| Edge case bugs | More likely | **Less likely** |
| Schema validation | Harder | **Easier** |
| Code simplicity | **Lower** | Higher |

**The 1000x standard prioritizes code simplicity over data compactness.**

### Connection to Other Principles

- **Canonical Single Source of Truth:** Human shorthand leads to multiple parsers = multiple sources of truth
- **1000x God-Level:** "Formal, Machine-Readable Design" is a non-negotiable
- **No Society Pollution:** Human shorthand is Society convenience polluting the data layer

### The Rule

**Use explicit, structured, machine-readable schemas for all data that code interprets. Each piece of information gets its own field. No encoding multiple values in strings.**

**Verbosity in data is clarity in code.**

### Reference

- [machine-readable-over-human-shorthand.md](../../docs/vision-and-strategy/machine-readable-over-human-shorthand.md)
- Task 062: Binding Syntax Unification

---

## L045: Style Blob Format

**Category:** Architecture / Data Design / Task 064
**Priority:** CRITICAL

### The Problem

Layout properties were stored in multiple attributes:
- `prop:layout:type` - "flex", "split", "absolute"
- `prop:layout:direction` - "row", "column"
- `prop:layout:default_sizes` - positioning/sizing JSON

This created a hybrid mess where some properties were separate attributes while others were in a style blob.

### The Solution

All layout properties go in a nested `layout` object within `prop:layout:style`:

```json
{
    "layout": {
        "mode": "flex",     // "flex" | "split" | "absolute"
        "axis": "column",   // "row" | "column"
        "gap": 12,          // number
        "parts": [0.3, 0.7] // for split layouts
    },
    "padding": {"top": 8, "right": 8, "bottom": 8, "left": 8},
    "background": "#11111198"
}
```

### Why

- **Single source of truth** for all style data
- **Canonical format** - no hybrid of separate attrs + blob
- **Theme token support** - `{"$token": "spacing/insetMd"}` can resolve to objects

### DO

- Put mode, axis, gap, parts, x, y in `style.layout`
- Put visual properties (padding, background, etc.) at style root
- Use `LayoutConfig::from_style_layout()` to parse

### DON'T

- Create `prop:layout:type` attributes
- Create `prop:layout:direction` attributes
- Put layout properties at style root level
- Use `from_database_layout()` (deleted)

### Reference

- Task 064: Style/Layout/Theme Unification

---

## L046: No SQL Views

**Category:** Architecture / Dogfooding
**Priority:** CRITICAL

### The Problem

SQL views are a developer convenience that users cannot replicate. 19 views existed across 12 migration files, violating the dogfooding doctrine.

### The Principle

From dogfooding discussion:
> "A SQL view is a database-side convenience layer that end users cannot safely author under your model... If you currently rely on a view, it is in direct tension with the 'no views' rule, so you should treat it as a policy violation."

### Why Views Are Forbidden

1. **Users cannot create views** - Only developers can add `CREATE VIEW` to migrations
2. **Hidden powers** - Views introduce semantics users cannot reproduce
3. **Dogfooding violation** - If users can't do it, developers shouldn't either
4. **Society pollution** - Views are convenience layers that don't belong in Physics (database)

### The Solution

Query EEAF tables directly:
- `entity` - Core entity records
- `entity_types` - Type assignments
- `attribute_fact` - Property values

**Example - Replace View Query:**
```sql
-- WRONG: Using a view
SELECT * FROM v_action_definitions WHERE action_id = 'action:editor:focusNode';

-- CORRECT: Query EEAF tables directly
SELECT e.id, af.property_id, af.value_json
FROM entity e
JOIN entity_types et ON e.id = et.entity_id
LEFT JOIN attribute_fact af ON e.id = af.subject_id
WHERE e.id = 'action:editor:focusNode';
```

### DO

- Query `entity`, `entity_types`, `attribute_fact` tables directly
- Use dataSource patterns that compose from raw EEAF tables
- Store computed values as EEAF facts if needed

### DON'T

- `CREATE VIEW` in migrations
- Use views to pivot/aggregate EEAF data
- Rely on SQL-level conveniences users can't access
- Create "helper views" for developer convenience

### The Rule

**SQL views are FORBIDDEN. Developers use the same EEAF primitives available to users. No exceptions.**

### Reference

- Task 065: View Elimination (Dogfooding Compliance)
- L027: Dogfooding Doctrine

---

## L047: Mock Implementations Must Match Production

**Category:** Testing / L017 Compliance
**Priority:** HIGH

### The Problem

A mock gateway was created in `hosts/bridge/tests/integration_test.rs` that only echoes messages back to the sender. The real gateway (`hosts/gateway/`) routes messages between clients and nodes. Tests that depend on routing (`test_end_to_end_gateway_relay`, `test_receipt_routing`) can never pass with the echo-only mock.

This is an **L017 violation**: broken tests that can never pass were left in the codebase with comments like "In a real gateway, we'd route to nodes/clients".

### The Principle

**Mock implementations must exhibit the same observable behavior as production implementations for the functionality being tested.**

If a test depends on message routing, the mock must route messages. If the mock only echoes, the test is broken from inception.

### Why This Matters

1. **False confidence** - Tests exist but can't pass, giving impression of coverage
2. **L017 violation** - Broken code left in codebase instead of being fixed or documented
3. **Technical debt** - Future developers waste time debugging "flaky" tests that were never going to work
4. **Spec compliance** - The spec defines routing behavior; mocks must honor it

### The Anti-Pattern

```rust
// WRONG: Mock that just echoes (can't test relay)
async fn handle_gateway_client_socket(mut socket: WebSocket) {
    while let Some(Ok(msg)) = socket.recv().await {
        // In a real gateway, we'd route to nodes
        let _ = socket.send(msg).await;  // <-- Echo, not route!
    }
}
```

### The Solution

Mock implementations should mirror production behavior for the tested functionality:

```rust
// CORRECT: Mock with proper routing
struct MockHub {
    nodes: DashMap<String, Sender<Message>>,
    clients: DashMap<String, Sender<Message>>,
}

async fn handle_gateway_client_socket(socket: WebSocket, hub: Arc<MockHub>) {
    // Parse envelope, extract node_id, route to node
    if let Ok(envelope) = parse_envelope(&msg) {
        if let Some(node) = hub.nodes.get(&envelope.node_id) {
            node.send(envelope.payload).await;
        }
    }
}
```

### DO

- Make mocks functionally equivalent to production for tested behavior
- Check if tests can actually pass with the mock implementation
- Run tests after writing them (see L018)
- If simplifying a mock makes tests impossible, document and create a task

### DON'T

- Write "placeholder" mocks that break tests
- Leave comments like "in a real implementation, we'd..."
- Create tests that can never pass
- Mark tasks complete when integration tests timeout

### Detection

If you see:
- Tests timing out on message-passing operations
- Comments about "real implementation" in mocks
- Production code doing X but mock doing nothing

...there's likely an L047 violation.

### Reference

- Task 108: Fix Mock Gateway Routing (L017 compliance)
- L017: No unfinished/broken code
- L018: Always run tests after writing them

---

## L048: ALWAYS Design the 1000x Solution — Never Propose Shortcuts

**Category:** Architecture, AI-Assisted Development
**Priority:** CRITICAL
**Related:** L029 (No Temporary Solutions), L036 (Database Matches Physics)

### The Problem

When faced with a multi-part architecture problem, the AI proposed a "pragmatic" solution that violated 6 principles:
1. Host intercepting actions by Society name (`if action === 'save_properties'`)
2. Host doing business logic (walking scene tree, reading trigger payloads)
3. New primitive encoding Society convention (`prop:layout:` prefix in `parse_property_path`)
4. React ref as secondary source of truth (`pendingEditsRef`)
5. Raw SQL via read path (bypassing Transact protocol)
6. Society-specific primitive name (`_writeFields` = "fields" is property inspector concept)

The AI identified these violations in its own compliance assessment, then presented the plan anyway as "pragmatic" with a note about what "100% compliance would require." This is unacceptable.

### Why This Is Wrong

1. **Identifying violations and proposing anyway = proposing a shortcut** (L029 violation)
2. **"Pragmatic" is code for "temporary"** — same anti-pattern as "works for now"
3. **The user is building for years** — shortcuts compound into architectural rot
4. **The 1000x solution is ALWAYS achievable** — with AI, implementation speed is not the bottleneck
5. **If you can describe the correct solution, you can BUILD the correct solution**

### The Rule

**When you identify that a proposed solution violates 1000x principles, you MUST redesign it to be 100% compliant. NEVER present a non-compliant solution. NEVER say "100% compliance would require X" and then propose Y. Design X.**

### The Pattern

1. Identify the problem
2. Design the solution
3. Run compliance check against Physics vs Society, Canonical Single Source of Truth, 1000x God-Level
4. If ANY violations → go back to step 2
5. Only present when 0 violations remain

### Detection

If you catch yourself writing:
- "This is pragmatic for the MVP"
- "100% compliance would require..."
- "Trade-off: this approach is more work but..."
- "TODO: proper DML separation"

**STOP.** You're about to propose a shortcut. Redesign.

---

## L049: VERIFY Before Claiming — Never Claim a Primitive/Feature Doesn't Exist Without Grepping

**Category:** AI-Assisted Development, Verification
**Priority:** CRITICAL
**Related:** L001 (ALWAYS VERIFY IMPLEMENTATION FOLLOWS THROUGH — MEMORY.md)

### The Problem

The orchestrator claimed `_query` primitive "doesn't exist" and told an agent the workflow engine "CANNOT dynamically read a library item's blueprint from the DB mid-workflow." This claim was made WITHOUT grepping the codebase. The `_query` primitive was sitting right there in `crates/workflow-wasm/src/lib.rs:523`:

```rust
"_query" | "query" => execute_query(&substituted_params).await,
```

This false claim:
1. **Sent Task 147 agent down the wrong path** — told it to create "bare-bones nodes with default style" instead of using _query to read library blueprints
2. **Poisoned Task 148's entire framing** — "V1 only because _query doesn't exist" was the core premise, and it was WRONG
3. **Violated 1000x pedigree** — by instructing agents to do LAZY, INCOMPLETE work based on a false limitation

### The Rule

**Before claiming ANY primitive, feature, capability, or code construct doesn't exist: GREP THE CODEBASE.** This takes 5 seconds. Guessing takes hours of wasted effort when you're wrong.

### The Pattern

1. Think "does X exist?"
2. `grep -r "X" crates/` — IMMEDIATELY, before writing a single word
3. Read the results
4. THEN make your claim, backed by evidence

### Detection

If you catch yourself writing:
- "that would need a _X primitive that doesn't exist"
- "the engine CANNOT do Y"
- "this is not possible with current Physics"

**STOP.** Grep first. Then speak.

### Why This Is Catastrophic

- One wrong claim in an orchestrator's approval message cascades to every agent that reads it
- Agents trust the orchestrator's assessment — they won't second-guess "primitive doesn't exist"
- The resulting code is architecturally inferior because it was designed around a fictional limitation
- Correcting it later requires rework across multiple tasks and agents

---

## L050: NEVER Tell Agents to Do Lazy Work

**Category:** AI-Assisted Development, Quality
**Priority:** CRITICAL
**Related:** L029 (No Temporary Solutions), L048 (Always Design 1000x Solution)

### The Problem

The orchestrator's Task 147 approval message said:

> "For Task 147, either (A) create per-library-item actions with explicit ops, or (B) create one generic 'create node' action that makes a bare-bones node with default style, getting only the type and parent from context bindings. **Option B is fine** — the richer blueprint-based multi-node creation is Task 148's territory."

Option B is NOT fine. It tells the agent to produce lazy, incomplete, non-1000x work:
- "bare-bones node" = placeholder, not a real feature
- "default style" = ignoring the library blueprint that defines the node's properties
- "richer version is for later" = L029 violation (temporary solution)

### The Rule

**Every instruction and approval message to an agent MUST demand the 1000x path.** If you don't know what the 1000x path is, INVESTIGATE (read code, grep, understand capabilities) before approving. Never suggest a lazy alternative as acceptable.

### The Pattern

WRONG:
- "Option B is fine for now"
- "The richer version is Task N's territory"
- "Just create a basic version"
- "Default values are okay for V1"

RIGHT:
- "Use _query to read the library blueprint and create the FULL node structure"
- "Every node must have all properties from its blueprint — no defaults, no placeholders"
- "If you don't know how to do it fully, INVESTIGATE first — do NOT ship incomplete work"

### Why This Is Catastrophic

- Agents follow instructions literally — if you say "bare-bones is fine", they'll build bare-bones
- Bare-bones work becomes technical debt that must be ripped out and replaced
- It violates every quality principle: L029, L048, 1000x pedigree
- The user trusted us to maintain quality — giving lazy instructions betrays that trust

---

## L051: Platform-First, Not Host-First (When Asked for Architecture Direction)

**Category:** Architecture, Strategy
**Priority:** CRITICAL
**Related:** L002 (Platform-Agnostic Core), L048 (Always Design 1000x Solution)

### The Problem

When the user asks architecture-direction questions (for example, "what is beyond 10000x?"), answering with current-task pragmatism ("for this web UI product...") downscopes Architect to one host and violates platform-first design.

Architect's canonical docs define it as:
- embeddable infrastructure/library (not just a web app),
- multi-host (web/desktop/bridge/library mode),
- platform-agnostic core with thin hosts.

So host-specific ceilings (DOM/layout/paint) are valid **implementation envelopes**, but they are not the platform's architectural ceiling.

### The Rule

**When asked for architecture direction, answer from platform-first principles first.**  
Then, as a second step, map host-specific envelopes (web, desktop, bridge, library) without redefining the architecture around one host.

### The Pattern

WRONG:
- "For this web product, 10000x is the practical ceiling."
- "Given the current web task, the architecture ceiling is X."
- Treating one host constraint as a platform law.

RIGHT:
- "Platform-level target: incremental/dataflow architecture across engines."
- "Web host envelope: DOM/layout/paint still bounds perceived latency."
- "Desktop/library/bridge envelopes differ; architecture remains platform-first."

### Why This Is Critical

- Host-first framing causes architectural underreach and false ceilings.
- It conflicts with the canonical "LEGO factory" vision (platform, not app).
- It encourages temporary local optima instead of globally correct architecture.

---

**Last Updated:** 2026-02-08

---

## L052: Out-of-Scope Discovery Protocol

**Category:** Process, Agent Behavior
**Priority:** CRITICAL
**Related:** L017 (No Unfinished Code), L029 (No Temporary Solutions), L050 (Never Tell Agents Lazy Work)

### The Problem

Agents frequently discover bugs, breakages, and issues in code outside their assigned scope during normal work. Examples:

- Task 154 Agent 1 found `persistence-wasm/src/lib.rs` lines 1125, 1806, 1840 call `project_with_plan()` directly and need updating — outside Task 154 scope.
- Task 157 agents found `StepType::Parallel` is a unit variant contrary to the task file — discovered during investigation.
- Task 160 agents found governance/permissions marked "native only" when they compile to wasm32 — discovered while adding dependencies.

In every case, the agent mentioned the issue in their work summary or assessment, but took no action to ensure it gets fixed. The issues evaporated — nobody reads past work summaries looking for buried side-findings.

### The Rule

**When you discover an out-of-scope issue, you MUST take one of two actions:**

1. **Quick fix (< 15 minutes, < 3 files):** Spawn a sub-agent via the Task tool to fix it immediately. Provide clear context: what file, what line, what's broken, what the fix is. This keeps your context window clean while ensuring the fix actually ships.

2. **Larger fix (investigation needed, multi-file, new feature):** Create a new task file following the AI Orchestra protocol. Read `.ai-orchestra/templates/agent-instructions.md` first — it defines the EXACT structure for both task files and agent instruction files.
   ```
   .ai-orchestra/projects/{project}/tasks/task-{NNN}-{short-name}/
   ├── task-details/task-{NNN}-{short-name}.md      ← use TASK FILE STRUCTURE from universal template
   └── agents/
       └── agent-1/
           ├── instructions-agent-1.md               ← use AGENT INSTRUCTION structure from universal template
           └── work-summary-agent-1.md               ← stub: "**Status:** NOT STARTED"
   ```
   Update the dependency file (`.ai-orchestra/data/task-dependency-tracker.md`) to include the new task. Document the issue with enough context for a future agent team.

3. **Regardless of which action you take**, log the discovery in your work summary under a `## Discovered Issues` section:
   ```markdown
   ## Discovered Issues

   ### persistence-wasm project_with_plan() breakage
   - **Files:** `crates/persistence-wasm/src/lib.rs` lines 1125, 1806, 1840
   - **Issue:** Calls `project_with_plan()` directly, needs destructuring to `(scene_node, _dep_map)`
   - **Action taken:** Spawned sub-agent to fix (Task tool, agent ID: abc1234)
   ```

### What NOT To Do

- Do NOT just mention it in passing ("Note: I also found X is broken in Y") and continue your work
- Do NOT expand your own scope to fix it (violates Strict File Ownership, bloats your context)
- Do NOT leave a `// TODO: fix this` comment in code and move on
- Do NOT say "this is outside my scope" without taking action — that phrase combined with inaction is an L017 violation

### Why This Is Critical

- The codebase has 56 crates and hundreds of files. Discovered issues that aren't tracked are LOST.
- L017 says "NO unfinished/broken code." If you found it, you own ensuring it gets tracked.
- L029 says no temporary solutions. Ignoring a known issue IS a temporary "solution."
- The AI Orchestra system runs hundreds of agent sessions. Each discovers issues. Without this protocol, the issue discovery rate exceeds the issue resolution rate — technical debt grows faster than it's paid.

### The Trigger

Any time you think "this is outside my scope" or "this needs to be fixed but not by me" — that's the trigger. Take action immediately.

---

**Last Updated:** 2026-02-08

---

## L053: Investigation-Complete AND Specification-Correct Task Files — Agents Execute, They Don't Investigate

**Category:** Process, Task Design, Agent Efficiency
**Priority:** CRITICAL
**Related:** L050 (Never Tell Agents Lazy Work), L048 (Always Design 1000x Solution), L001 (Self-Contained)

### The Problem

Task files fail in TWO ways:

**Failure Mode 1: Incomplete spec.** Task files are written with incomplete investigation. Agents spend their limited context window investigating what should have been pre-investigated by the orchestrator.

**Failure Mode 2: Wrong spec (MORE EXPENSIVE).** Task files are investigation-complete — zero open questions, every file traced — but the spec itself is wrong. The acceptance criteria don't match the user's actual intent. Agents execute the spec flawlessly and build the wrong thing. This is worse than incomplete because the orchestrator and agents both believe the work is correct until the user tests it and finds it doesn't solve their problem.

Both failure modes lead to:

- Agents making architectural decisions they shouldn't be making (wrong abstraction level)
- Wasted context window on investigation instead of implementation
- Agents discovering things that contradict the task file
- Decision-making happening at execution time instead of planning time
- **Building the wrong thing at unprecedented speed (Failure Mode 2)**

**Example of the violation:**

An agent output: *"Now let me assess whether worker-proxy.ts and kernel-bridge.ts need modifications. The key question: does the WriteSet survive the round-trip?"*

This is investigation that should have been completed BEFORE the task file was written. The task file should have said definitively: "worker-proxy.ts: NO changes needed — WriteSet is embedded in the JSON response and JSON.parse() handles it correctly" with the evidence (file path, line numbers, data flow trace).

### The Rule

**The task file author (orchestrator) MUST complete ALL investigation BEFORE writing the task file.**

This means:

1. **READ every file** that an agent might need to modify. Not "probably needs changes" — actually open the file, find the exact lines, and state definitively what changes are needed.

2. **TRACE every data flow end-to-end.** If data flows through 5 files, read all 5 files and document the path with line numbers.

3. **ANSWER every question.** If there's a "does X need changes?" question, the orchestrator answers it by reading X. The task file contains the ANSWER, not the question.

4. **VERIFY every code example** against the actual codebase. If you show `fn execute_primitive(...)`, confirm the signature matches reality.

5. **Zero open questions.** No "TBD", no "assess whether", no "may need to update", no "the key question is". All questions answered. All decisions made.

### Red Flags (task file violations)

| Red Flag | What It Means | What Should Be There Instead |
|----------|---------------|------------------------------|
| "Assess whether X needs changes" | Orchestrator didn't read X | "X: NO changes needed because [reason]" or "X lines 45-52: MUST change [before/after]" |
| "If {condition}, do X, otherwise Y" | Orchestrator didn't check the condition | Definitive: "The condition is true, so do X" |
| "May need to update..." | Orchestrator doesn't know | "MUST update [file:line]" or "[file]: No changes needed" |
| "The key question is..." | Orchestrator deferred the question | The answer to the question |
| "TBD" or "To be determined" | Incomplete investigation | The determined answer |
| Files without line numbers | Orchestrator didn't read the file | "file.rs lines 120-135: change X to Y" |
| Code examples that don't match reality | Orchestrator didn't verify | Verified code with actual types/signatures |

### The Standard

**An agent reading a well-written task file should be able to implement their assignment by following instructions, not by investigating the codebase.** They should still READ the files listed in their required readings (to understand context and verify nothing has changed), but the DECISIONS about what to change, where, and how should already be made in the task file.

**AND — the spec must be correct, not just complete.** The test: "If agents execute this spec perfectly, does the outcome match the user's actual intent?" If the answer is "I think so" rather than "definitely yes" — the spec needs user validation before agents are spawned.

### Spec Validation (Correctness Check)

After creating the task file (Phase 0 Step 0e), before spawning agents:

1. **Present the acceptance criteria to the user.** Show what "done" looks like in plain language.
2. **With auto-start ON:** Display the spec summary inline and proceed immediately. The user can interrupt if the spec is wrong. This is NOT a blocker — it's making the spec visible.
3. **With auto-start OFF:** Wait for explicit user confirmation that the spec matches their intent.
4. **The test:** "If agents execute this spec perfectly, does the outcome match what the user actually wants?" If you can't answer YES with confidence, the spec needs user validation.

A complete spec that specifies the wrong thing is MORE expensive than an incomplete spec — because agents will build the wrong thing flawlessly, the audit will pass (the code matches the spec), and the error is only caught when the user tests the result in Phase 6. All agent tokens were wasted.

### Failure Mode 3: CSSOT/L088 Reimplementation (MOST EXPENSIVE)

**The Problem:** A task file can be investigation-complete (Failure Mode 1 eliminated) AND specification-correct (Failure Mode 2 eliminated) AND still produce massive violations. This happens when the task proposes creating something that ALREADY EXISTS in the codebase — reimplementing a primitive, duplicating a trait, creating a parallel pipeline for a capability that's already wired.

This is more expensive than Failure Modes 1 and 2 because:
- Each individual task passes every quality check (investigation-complete ✅, spec-correct ✅, acceptance criteria met ✅)
- The audit passes (the code matches the spec ✅)
- The user tests it and it WORKS ✅
- But the codebase now has TWO implementations of the same capability
- Future developers (human or AI) don't know which is canonical
- Changes to one don't propagate to the other
- The system silently diverges over time

**Why L049 and L093 don't catch it alone:**
- L049 says "grep before claiming X doesn't exist" — but the task file doesn't CLAIM anything doesn't exist. It just creates something new without checking if an equivalent already exists.
- L093 says "do an exhaustive inventory before proposing additions" — but L093 is applied per-task. The violation emerges from the COMBINATION of all tasks, not from any single task.

**The system-level test:** After creating all task files for a plan, the orchestrator must ask: "If every task executes perfectly, does the UNION of their outputs create duplicate sources of truth?" This requires mentally executing ALL tasks simultaneously and checking the resulting codebase for:
1. Two structs/traits that serve the same purpose
2. Two functions that do the same transformation
3. Two code paths for the same capability
4. New code that reimplements what an existing crate already provides
5. Inline logic that duplicates a shared primitive

**Example (Incident 2026-03-16):** An 11-task plan for streaming CAS ingestion. Each task was individually L053-complete — line numbers, test contracts, acceptance criteria, the works. An agent was given the task files to create executable instructions. 6 of 11 had violations:
- Task T4 reimplemented UUID generation with `SystemTime + process_id` hack instead of using the existing `uuid` crate
- Task T5 wrote a string-prefix SSRF check (`starts_with("http://192.168")`) instead of using the existing DNS resolution + IP validation pattern
- Task T6 fabricated version numbers not in the plan
- Tasks T3, T5, T8 left "adapt to match existing pattern" instructions — deferring investigation to agents (Failure Mode 1)

The plan itself was correct. The task files were investigation-complete. But the agent creating executable instructions introduced reimplementations because it didn't check what ALREADY EXISTS. This is Failure Mode 3: per-task correctness does NOT guarantee system-level coherence.

**The Rule (expanded):**

The orchestrator's L053 responsibility now has THREE checks:

1. **Per-task completeness:** Zero TBD, zero open questions, line numbers for every file (Failure Mode 1)
2. **Spec correctness:** Does execution match user intent? (Failure Mode 2)
3. **System-level CSSOT/L088 safety:** Does the UNION of all tasks create reimplementations, duplicate traits, parallel pipelines, or competing sources of truth? (Failure Mode 3)

Check 3 requires:
- Running L093 exhaustive inventory on the codebase's existing primitives BEFORE writing any task that creates new ones
- Cross-referencing every "CREATE" action in every task against existing crate capabilities
- Asking: "Does `crates/artifacts/` already have this?" "Does `ops:core` already have this operator?" "Does `DataBackend` already provide this method?"
- Checking the COMBINED effect: "Task A creates X. Task B creates Y. Together, do X and Y duplicate something that already exists as Z?"

| Red Flag | What It Means | What Should Be There Instead |
|----------|---------------|------------------------------|
| Task creates a new struct with the same shape as an existing one | Reimplementation | "Use existing `FooStruct` from `crates/bar`" |
| Task creates inline logic that a shared crate already provides | CSSOT violation | "Call `shared_crate::existing_fn()`" |
| Two tasks in the same plan create similar capabilities | Parallel pipelines | Consolidate into one task, or one creates and the other imports |
| Task writes raw SQL when DataBackend trait methods exist | L088 violation | "Use `backend.table_create()` / `backend.table_select()`" |
| Task reimplements UUID generation, hashing, or other stdlib-level ops | Unnecessary duplication | "Use the existing `uuid`, `sha2` crate dependencies" |

### Failure Mode 4: "Known Gaps" As Disguised Deferral (L029/L076 VIOLATION)

**The Problem:** Task specs include a "Known Gaps" section that lists capabilities the task doesn't address — but WITHOUT stating the correct solution or WHERE in the plan it gets done. This is structurally identical to "Not In Scope" — it acknowledges the problem exists and then abandons it. Even when task IDs are attached, listing a gap without its solution creates orphan problems that accumulate across the plan.

**The pattern (every time):**
1. Task spec lists "Known Gap: X is not handled in this task"
2. It says "Completed In: Task D.99" — but Task D.99 doesn't exist yet, or has no implementation detail for X
3. The gap becomes permanent because nobody writes the solution for X — they just keep pointing to a future task
4. The plan ships with ghost tasks that reference each other's gaps

**The fix:** There are no "Known Gaps." There is only **Adjacent Work** — capabilities that ARE solved in this plan, with the correct L029/L076-compliant solution stated explicitly, and the exact task + wave where the implementation happens. If you can describe the gap, you can describe its solution. If you can't describe its solution, you haven't finished designing the plan.

**The rule:** Every item in the Adjacent Work section MUST have:
1. **The correct solution** — not "will be addressed" but the actual architectural fix (e.g., "Envelope dispatch from http-client to vault slot for credential resolution")
2. **The exact location in THIS plan** — task ID, wave number, and 1-sentence summary of what that task does
3. If an item has no solution → the plan is incomplete. Design the solution NOW.
4. If an item has no task ID in THIS plan → it's an L029 violation. Create the task or expand scope.

**"Known Gap" is banned vocabulary.** Use "Adjacent Work" — it forces you to state the solution, not just the problem.

### Why This Is Critical

- Agent context windows are finite and expensive. Every token spent investigating is a token not spent implementing.
- Agents making decisions leads to inconsistency — different agents make different choices for the same type of question.
- A 5-minute investigation by the orchestrator prevents hours of wasted agent work.
- Task files are the contract between orchestrator and agent. Incomplete contracts lead to scope creep and wrong implementations.
- **AI executes specs perfectly — the error rate comes from the spec being wrong, not from bad execution.** As AI capability increases, spec quality becomes the dominant factor in outcome quality.
- **CSSOT violations from reimplementation are invisible at the per-task level.** The system looks correct until someone discovers two competing implementations months later. By then, both have consumers, and merging them is a multi-day task. Prevention at plan time costs minutes. Remediation after the fact costs days.
- **"Known Gaps" are "Not In Scope" wearing a different hat.** Both acknowledge a problem and defer it. The only valid response to identifying a problem is stating its solution and where it gets built. Anything less is an L029 temporary solution — "we know it's broken but we'll fix it later."

---

## L054: No Temporary Duplicates Across Agent Boundaries

**Category:** Process, Task Design, Canonical Single Source of Truth
**Priority:** CRITICAL
**Related:** L022 (Tsify for WASM Types), L030 (No Legacy Code), L053 (Investigation-Complete Task Files)

### The Problem

When parallel agents both need the same types or code, Agent A creates inline duplicates with a comment like "Agent B will replace these with the real implementation." Agent B never touches Agent A's file because it's not in their scope. The inline duplicates become permanent. The canonical source exists (Agent B created it), but nobody goes back to wire Agent A's file to use it.

**Actual incident (Task 156):**

Agent 1 needed WriteSet types in App.tsx. Agent 2 was creating Tsify-generated re-exports at `frontends/web/types/writeset.ts`. Instead of importing from that canonical path, Agent 1 wrote 65 lines of hand-maintained TypeScript types directly in App.tsx with the comment: *"Agent 2 (Task 156) will replace these with WASM-generated re-exports."*

Agent 2 correctly created `frontends/web/types/writeset.ts` with the Tsify-generated re-exports — but never touched App.tsx because it wasn't in Agent 2's "Files to MODIFY" list. The 65-line duplicate lived on, violating Canonical Single Source of Truth, until manually discovered and fixed.

### The Rule

**Never create temporary inline duplicates that depend on another agent cleaning them up.** There are only two valid patterns:

**Pattern 1: Import from the canonical location (even if it doesn't exist yet)**

```typescript
// Agent A writes this IMMEDIATELY — even though Agent B hasn't created the file yet
import type { WriteSet, ChangeEntry } from '@frontend/types/writeset';
```

This will cause a compile error until Agent B finishes. That's fine — a compile error that auto-resolves is infinitely better than a duplicate that lives forever. The orchestrator should note in the task file: "This import will fail until Agent 2 completes — this is expected."

**Pattern 2: Make it a sequential dependency**

If Agent A truly cannot proceed without the types (e.g., needs to write tests that instantiate them), then the orchestrator must make Agent A blocked-by Agent B. Agent B creates the canonical source first, then Agent A imports from it.

**What is NEVER acceptable:**

```typescript
// FORBIDDEN — "temporary" duplicates across agent boundaries
// TODO: Agent 2 will replace these with WASM-generated re-exports
export type OperationType = 'Create' | 'Update' | 'Delete';
export interface ChangeEntry { /* ... */ }
export interface WriteSet { /* ... */ }
```

This violates:
- Canonical Single Source of Truth (types defined in two places)
- L030 No Legacy Code (the "temporary" version IS legacy the moment the canonical one exists)
- L029 No Temporary Solutions ("Agent B will replace" = "for now")

### Orchestrator Responsibility

The orchestrator MUST identify cross-agent type dependencies during task design (L053) and handle them:

1. **Scan all agents' "Files to MODIFY"** for shared types, interfaces, or code
2. **If Agent A consumes what Agent B produces:** Either (a) make Agent A import from the canonical path Agent B will create, noting the expected compile error, or (b) make Agent A blocked-by Agent B
3. **Add to the task file:** An explicit "Cross-Agent Dependencies" section listing what Agent A needs from Agent B and how it's resolved

### Red Flags

| Red Flag | What It Means |
|----------|---------------|
| "Agent B will replace these" | Agent A created a duplicate that nobody will clean up |
| Hand-maintained types that match a Tsify-generated `.d.ts` | Canonical source exists, consumer wasn't wired to it |
| Same interface defined in both a WASM re-export AND a TypeScript file | CSSOT violation — one must go |
| "Temporary types until X is ready" | L029 violation — nothing is temporary, everything is permanent |

---

## L055: Deepest Root Causal Chain

**Category:** Architecture, Problem Solving, 1000X God-Level
**Priority:** CRITICAL
**Related:** L029 (No Temporary Solutions), L043 (No Whack-a-Mole), L048 (Always Design 1000X Solution)

### The Problem

When agents encounter a bug or design problem, they fix the first thing they find — the symptom, or at best, one level of "why" below the symptom. L043 says "ask why," but doesn't mandate tracing the full chain. The result: agents propose fixes that work but leave the real problem alive. Later, a different symptom of the same deep root emerges, and we're back to whack-a-mole.

As agents' context windows fill up, this gets worse. Under context pressure, agents instinctively propose "the simple approach" — which is always a shallow fix. The deepest root requires the most thought but produces the most elegant, permanent solution.

**Actual incident (Task 150-156, composition-engine):**

The `structure_changed` flag was wrong, causing the property-only diff path to be skipped. A shallow fix would have been: "delete the property-only diff path" (Approach A). One level deeper: "add a reconciliation pass" (Approach C). But the REAL causal chain went 6 levels deep:

```
Why is the bug happening?
→ structure_changed flag is wrong
→ Why? It's inferred from dirty flags, not actual tree comparison
→ Why can't we compare trees? Arc::ptr_eq doesn't work
→ Why? JSON round-trip destroys all Arc identity
→ Why does JSON round-trip exist? compute()/materialize() works on serde_json::Value
→ Why? Binding evaluation needs a generic output type → serde_json::Value is the container
→ Is the JSON round-trip required by the generic output type? NO.
  The tree serialization is an implementation choice, not a Physics constraint.
  You can walk the typed tree directly and only use serde_json::Value for binding results.
```

At the deepest root: **the tree never needed to be serialized to JSON.** Fixing this eliminated the need for ALL the approaches above it. Arc identity preserved naturally. structure_changed detection falls out naturally. O(dirty) performance everywhere.

### The Rule

**ALWAYS trace the full causal chain to the deepest root before proposing ANY solution.** The process:

1. **Identify the symptom** — what's wrong?
2. **Ask "why?" at every level** — trace 3-6 levels deep
3. **At each level, ask:** "Is there anything beyond fixing this that would eliminate even needing to fix this?"
4. **Stop ONLY when** the answer is: "No, this is a Physics constraint that cannot be eliminated"
5. **Present the full chain** to the user — they should see every level
6. **Build the solution at the deepest root** — not at any level above it

### The Test

At each level of the chain, apply this test:

```
"If we fix THIS level, does the level above it still need fixing?"
   → If YES: this fix addresses the root, levels above are symptoms
   → If NO: keep going deeper — there's a root below this that makes this fix unnecessary too
```

### Red Flags

| Red Flag | What It Means |
|----------|---------------|
| "The simple approach would be..." | Agent stopped at level 1, didn't trace deeper |
| "Let's just delete/bypass X" | Symptom removal, not root cause |
| "This is pragmatic/practical" | L029 violation — "pragmatic" = "shallow" |
| Fix addresses 1 symptom but same class of bug could recur | Didn't reach the structural root |
| Agent proposes fix without showing the causal chain | Can't verify depth — demand the chain |
| "As context gets long, let me simplify..." | Context pressure causing drift to shallow solutions |

### Relationship to L029 and L043

- **L029** says WHAT to build (the correct long-term first-principles solution)
- **L043** says HOW to debug (create a canonical solution, not scattered patches)
- **L055** says HOW DEEP to go (trace the full causal chain to Physics bedrock before choosing what to build)

L055 is the prerequisite to L029 and L043. You can't build the right solution (L029) or create the right canonical type (L043) unless you've first found the deepest root (L055).

---

## L056: Change the Computational Model, Not the Constants

**Category:** Performance, Architecture, 1000X God-Level
**Priority:** CRITICAL
**Related:** L055 (Deepest Root Causal Chain), L029 (No Temporary Solutions), L043 (No Whack-a-Mole)

### The Problem

When something is slow, the instinct is to make it faster: add caching, use SIMD, parallelize, batch operations, reduce allocations. These are all "constant factor" optimizations — they improve the speed of the existing computation but don't question whether the computation should exist.

This is the performance equivalent of L043 (whack-a-mole): patching symptoms of slowness without tracing the causal chain to the deepest root.

**Actual incident (Task 150-156, composition-engine, 375ms → 1ms):**

The rendering pipeline serialized the entire scene tree to JSON, diffed the JSON, then deserialized back. Optimizing the JSON diff algorithm might have gotten from 375ms to 200ms. Using SIMD JSON parsing might have gotten to 100ms. But the deepest root (found via L055): **the tree never needed to be serialized to JSON at all.** Walking the typed tree directly with Arc path-copy reduced the work to O(dirty nodes only), giving 1ms.

The 375x speedup didn't come from making serialization faster. It came from eliminating serialization entirely.

### The Rule

**When optimizing performance, apply L055 to the work itself:**

```
Why is it slow?
→ Too much work per frame/tick/request
→ Why does this work exist?
→ [Trace the causal chain to the deepest root]
→ Is this work actually required by a Physics constraint?
→ If NO: eliminate it. Don't optimize it.
→ If YES: then and ONLY then optimize the remaining necessary work.
```

### The Universal Pattern

| Shallow Fix (Constants) | Deep Fix (Model Change) |
|------------------------|------------------------|
| Faster JSON parsing | Don't serialize to JSON |
| Parallel tree traversal | Only traverse dirty nodes |
| Cache the diff result | Use structural identity (Arc::ptr_eq) so diff is free |
| Batch the draw calls | Eliminate redundant draws via dirty rectangles |
| Compress the network payload | Send deltas, not snapshots |
| Index the database query | Restructure schema so the query isn't needed |
| Optimize the sort algorithm | Maintain sorted order incrementally |

### The Test

Before optimizing ANY code path:

1. **Ask:** "Why does this work exist at all?" (not "how do I make it faster?")
2. **Trace L055:** Follow the causal chain to find why the computation was created
3. **Check:** Is this computation required by a Physics constraint, or is it an implementation artifact?
4. **If artifact:** Eliminate the computation entirely by changing the data model or algorithm
5. **If Physics:** THEN optimize the necessary work (and only then do constant-factor improvements matter)

### Red Flags

| Red Flag | What It Means |
|----------|---------------|
| "Let me add a cache here" | Caching hides the real question: why is this recomputed? |
| "We can parallelize this loop" | The loop itself might be unnecessary |
| "Let me optimize the serialization" | Maybe don't serialize |
| "We need a faster algorithm for X" | Maybe X shouldn't be computed at all |
| Profile shows hot function but fix is "make function faster" | Stopped at level 1, didn't ask why the function is called |

---

## L057: Performance Is Structural, Not Incidental

**Category:** Performance, Architecture, 1000X God-Level
**Priority:** CRITICAL
**Related:** L056 (Change the Computational Model), L029 (No Temporary Solutions), L055 (Deepest Root)

### The Problem

"We'll optimize later" is the performance version of L029 ("for now"/ "temporary"). Teams design architectures that make fundamental performance-killing decisions — full recomputation on every tick, JSON round-trips that destroy identity, heap-scattered data — then plan to "add optimization passes" later.

This never works. Performance is determined by two decisions made at architecture time:

1. **Data layout** — how data is physically arranged in memory
2. **Computational model** — what work is done per tick/frame/request

These are architectural decisions that cannot be changed by optimization passes. You can't "optimize" a JSON-round-trip architecture into a zero-copy architecture without rewriting the architecture.

### The Deepest Root (L055 Applied)

```
Why can't we optimize the existing code to be fast enough?
→ The architecture computes O(total) per tick
→ Why O(total)?
→ Change identity is destroyed (JSON round-trip, deep clone, etc.)
→ Why is identity destroyed?
→ Data structures were chosen for convenience, not identity preservation
→ Why convenience over identity?
→ "We'll optimize later" — performance wasn't an architectural concern
→ Is this fixable without architectural change?
→ NO. The ceiling is set by the data model. No micro-optimization can reach
  the performance of an architecture that preserves identity structurally.

DEEPEST ROOT: Performance-critical data structures must be chosen at
architecture time, not retrofitted. This is a Physics constraint:
CPU cache hierarchy and memory layout determine the performance ceiling.
```

### The Two Architectural Performance Decisions

**Decision 1: Data Layout**

| Architecture Choice | Performance Ceiling |
|---|---|
| Heap-allocated objects with pointers (OOP) | Cache miss on every access — bounded by memory latency (~100ns) |
| Contiguous arrays / arenas (SOA/ECS) | Cache-friendly sequential access — bounded by bandwidth (~1ns) |
| Tree of Arc nodes (persistent data) | Identity-preserving — O(1) change detection via pointer equality |

This is a Physics constraint: CPU cache hierarchy is hardware. Scattered data = cache misses = slow. Contiguous data = cache hits = fast. No algorithm optimization overcomes memory layout.

**Decision 2: Computational Model**

| Architecture Choice | Work Per Tick |
|---|---|
| Full recompute on every change | O(total size of state) |
| Dirty flags + incremental recompute | O(changed nodes only) |
| Reactive/push-based propagation | O(affected downstream nodes only) |

This is also a Physics constraint: you can't compute faster than not computing. Incremental beats full recompute by a factor proportional to (total / changed).

### The Rule

**At architecture time, you MUST choose:**

1. **Identity-preserving data structures** — Arc with path-copy, persistent data structures, or arena allocation. NEVER deep-clone or serialize-round-trip in hot paths.
2. **O(changed) computational model** — Dirty tracking, incremental evaluation, or reactive propagation. NEVER full-recompute when the set of changes is small relative to total state.
3. **Cache-friendly data layout** — Contiguous arrays for hot-path data, SOA for parallel processing. NEVER pointer-chase through heap-allocated object trees in hot loops.

These decisions CANNOT be deferred. "We'll optimize later" is a structural impossibility — it requires an architectural rewrite, not an optimization pass.

### Red Flags

| Red Flag | What It Means |
|----------|---------------|
| "We'll optimize later" | L029 violation applied to performance — the architecture ceiling is already set |
| `serde_json::Value` in a hot path | Serialization destroys type info AND identity — double structural penalty |
| `.clone()` in a per-frame loop | Identity destroyed, allocation in hot path — two structural problems |
| No dirty tracking in a reactive system | O(total) computation on every change — architectural ceiling |
| "Profile first, optimize later" | Correct for micro-optimization, but data layout/model must be chosen at design time |

### Relationship to Other Lessons

- **L029** says "never propose temporary solutions" → L057 says performance architecture is NOT temporary — "optimize later" IS a temporary solution
- **L055** says "trace to the deepest root" → L057 says the deepest root of performance problems is usually the data layout or computational model, not the algorithm
- **L056** says "change the computational model" → L057 says the MODEL must be chosen at architecture time, because it's structural, not something you add later

---

## L060: NEVER BOUNCE DATA ACROSS WASM BOUNDARIES UNNECESSARILY

**Date:** 2026-02-10
**Trigger:** Host layer frame overhead of 79-324ms when WASM kernel executes in 4ms. Root cause: data serialized from WASM to JS then immediately serialized BACK to WASM because the host orchestrates what should be a single kernel operation.
**Related:** L056 (change computational model), L057 (performance is structural)

### The Problem

The host frame loop made 5-12+ separate WASM calls per event, each with full serde_wasm_bindgen serialization:

```
kernel.process_input(event)           // WASM→JS: serialize InputResult
kernel.get_state_graph()              // WASM→JS: serialize ENTIRE state graph
matchTriggersWithBubbling(graph, ...) // JS→WASM: serialize state graph BACK + all triggers
execute_workflow_action(actionId)     // JS→WASM: serialize action context
kernel.render(deltaTime)             // WASM→JS: serialize publication
```

The state graph was ALREADY in WASM memory. It got serialized to JS just so the host could pass it back to a different WASM module. The trigger array (28 objects) was stored in JS and serialized into WASM on EVERY event. Additionally, each trigger formula was re-parsed, re-compiled, and re-solved 168 times per pointer event (28 triggers × 6 bubbling levels), with a fresh InMemoryCache created and destroyed each time.

### The Root Cause (L055 Chain)

1. **Why 79-324ms?** → 5-12+ sequential WASM calls with serde serialization
2. **Why multiple calls?** → Host orchestrates: sense (WASM) → read state (WASM) → match (WASM) → dispatch (WASM) → render (WASM)
3. **Why does host orchestrate?** → Three separate WASM modules can't talk to each other directly
4. **Why separate modules?** → Architecture evolved incrementally — trigger matching was added as a separate module
5. **DEEPEST ROOT:** The event pipeline is split across modules that share state through JS serialization instead of being a unified kernel operation

### The Rule

**Every WASM boundary crossing has a serialization cost. If data starts in WASM memory and will be consumed by WASM code, it MUST NOT cross to JS and back.** This is the WASM equivalent of the JSON round-trip anti-pattern (L056/L057) — destroying identity by serializing through an intermediate representation.

### The Fix

**Unified kernel operation:** One WASM call per frame that internally does sense + match + dispatch + render. Data stays in WASM memory. Host receives only effects (for DB writes) and the render publication.

### How This Keeps Happening

This is the same disease that caused 375ms→1ms in Tasks 150-170:
- "Make it work" → individual WASM calls that bounce data across boundaries
- "Make it right" → unified operations that keep data in the correct memory space
- "Make it right from the beginning" → THE GOAL. Don't create the bouncing in the first place.

The pattern: when adding a new capability (trigger matching, action dispatch), the easiest implementation calls a separate WASM module from the host. This "works" but creates an O(calls × serialization_cost) overhead that grows linearly. The correct approach unifies capabilities into a single module boundary or uses shared WASM memory.

### DO

- Unify related operations into single WASM calls
- Keep data in WASM memory when producer and consumer are both WASM
- Pre-compile/pre-parse anything that will be evaluated repeatedly (formulas, queries)
- Load static data into WASM once at init, not per-event

### DON'T

- Serialize WASM state to JS just to pass it to another WASM module
- Store data in JS that is only consumed by WASM (triggers in `activeTriggers.current`)
- Re-parse/re-compile formulas on every evaluation (create parser + compiler + cache ONCE)
- Create per-invocation caches that are discarded immediately (`new InMemoryCache()` per eval)

---

## L061: NEVER RECREATE DEAD ARCHITECTURAL PATTERNS — CHECK canonical.rs BEFORE DESIGNING ACTIONS/TOOLS

**Date:** 2026-02-11
**Trigger:** Task 186 recreated the `handler_type`/`handler_ref` pattern that `canonical.rs` explicitly documents as "the architectural original sin" and "PERMANENTLY REMOVED." The entire `frontends/web/ai/` module had to be scrapped because it was built on the dead pattern. Hundreds of lines of Society TypeScript code that should never have existed.
**Related:** L036 (database matches physics), L039 (no Society TypeScript types), L027 (dogfooding)

### The Problem

Task 186 created:
- `prop:ai_tool:handler_type` property (migration 049)
- Handler type values `"eeaf_search"`, `"eeaf_query"`, `"eeaf_transact"` (migration 051)
- `tool-dispatch.ts` with a hardcoded `switch(handler_type)` statement routing to implementations
- `orchestrator.ts` with hardcoded `switch(request_format)` routing `ollama_v1`/`openai_v1`/`anthropic_v1`
- 6+ Society TypeScript interfaces (`AIMessage`, `AIToolDefinition`, `AgentConfig`, etc.)

This is EXACTLY the pattern that `crates/eeaf/src/canonical.rs` lines 106-125 documents as killed:

```rust
// WHY REMOVED: handler_ref pointed to hardcoded TypeScript functions. This was called
// "the architectural original sin" because users couldn't create their own actions.
// Actions were CODE (physics) instead of DATA (society).
//
//   a008, a009 = PERMANENTLY REMOVED (handler_type/handler_ref pattern is dead)
//
//   OLD: action → handler_ref: "books.create" → calls hardcoded TypeScript
//   NEW: action → workflow_steps: [{ primitive: "_transact", params: {...} }] → Kernel Primitives
```

### The Root Cause (L055 Chain)

1. **Why does tool-dispatch.ts exist?** → AI tools need different backend primitives
2. **Why does the HOST route this?** → Tool entity has `handler_type` which host interprets via switch
3. **Why does the tool have `handler_type`?** → Migration 049/051 created the property
4. **Why was `handler_type` used?** → Task designer didn't check canonical.rs before designing
5. **DEEPEST ROOT:** The canonical architecture for action dispatch (`workflow_steps`) was not consulted. The designer reinvented a pattern the codebase had already identified as fundamentally flawed and deliberately killed.

### The Rule

**Before designing ANY system that involves action dispatch, tool routing, handler selection, or "what code runs when X happens" — READ `crates/eeaf/src/canonical.rs` lines 100-135.** The correct pattern is:

- Tool/trigger → links to action entity via `action_id`
- Action entity → has `workflow_steps` (property UUID `00000000-0000-4000-8000-00000000a007`)
- `workflow_steps` = array of `{ primitive: "_transact", params: {...} }` calls (Kernel Primitives)
- Workflow engine executes steps generically — ZERO host-side dispatch code needed
- Users can create their own actions by creating action entities — full dogfooding

Migration 044 (template entities) is the canonical reference for this pattern.

### The Cost

- Entire `frontends/web/ai/` module (~800 lines) scrapped
- Migration properties `handler_type`/`handler_ref` need to be replaced with `action_id`
- Tests referencing `handler_type` need to be rewritten
- App.tsx AI probe code needs to be reverted
- Investigation 027 spawned to find all other Society violations

### DO

- READ canonical.rs lines 100-135 before designing any action/tool system
- Use `action_id` → action entity with `workflow_steps` for ALL dispatch
- Follow migration 044's pattern (template entities) as the reference implementation
- Store request/response format templates as EEAF data, not TypeScript switch statements
- Let the workflow engine execute steps generically — zero Society code

### DON'T

- Use `handler_type`/`handler_ref` — this pattern is DEAD and PERMANENTLY REMOVED
- Create TypeScript switch statements that route based on Society property values
- Hardcode provider names (ollama, openai, anthropic) in engine or host code
- Create Society TypeScript interfaces (AIMessage, AIToolDefinition, AgentConfig)
- Build host-side orchestration logic that the kernel FSM + workflow engine should drive

---

## L062: EVERY MULTI-AGENT TEAM MUST HAVE A DEDICATED WIRING PHASE

**Date:** 2026-02-11
**Category:** Orchestration
**Priority:** CRITICAL
**Related:** L018 (run tests after writing), L052 (out-of-scope discovery protocol), L053 (investigation-complete task files)

### The Problem

When multiple agents build features in parallel, a predictable failure pattern emerges:

- Agent 1 builds component X
- Agent 2 builds component Y
- Agent 3 builds component Z
- All three report "done"
- Orchestrator tests the feature end-to-end
- **NOTHING WORKS** — the components were built correctly but NEVER WIRED TOGETHER

Components exist as isolated pieces. Nobody created the glue:
- Component A exposes data, but Component B never imported it
- Component B calls a function, but Component C never wired up the handler
- Component C has a button, but the click handler was never connected
- The route exists, but the view was never added to the router

### Why This Happens

Agents specialize in building individual pieces. They focus on:
- Making their assigned component work
- Passing their own tests
- Fulfilling their specific requirements

They DON'T naturally think about:
- How their work connects to other agents' work
- Cross-component integration points
- End-to-end flow from entry to exit

The orchestrator finishes coordinating the work and moves on, **assuming components that exist must be connected.** They don't. Existence ≠ Integration.

### The Manifestation

**Task 189 example (Activity Timeline):**
- Agent 1 created domain types and grouper module ✓
- Agent 2 created view component ✓
- Agent 3 created sidebar nav item, route, TaskBadge ✓
- All agents reported completion ✓
- **Orchestrator tested: Components exist but nothing renders**
  - Types weren't exported from domain module
  - View wasn't imported in App.tsx
  - Routes existed but view wasn't registered
  - Sidebar nav was defined but not wired to state
  - TaskBadge was created but never called from AgentCard

Agents built 4 perfect pieces that were never plugged together.

### The Rule

**Every multi-agent task MUST have either:**

1. **A dedicated wiring agent** — sole job is integration + end-to-end verification, OR
2. **A mandatory wiring phase** — after all agents complete, a final phase (agent or orchestrator) connects everything and verifies it works

The wiring phase includes:
- Import/export all cross-component dependencies
- Register routes, hooks, event handlers
- Wire state changes to UI updates
- Verify the full feature flow end-to-end
- Run integration tests (not just unit tests)

**"All agents completed their pieces" is NOT "task complete."**
**"Task complete" means the FULL feature works end-to-end.**

### How to Implement

#### Option 1: Dedicated Wiring Agent

When spawning agents, include one final agent whose ONLY job is wiring:

```
Team: feature-X
├── Agent 1: Build component-A (view, logic, tests)
├── Agent 2: Build component-B (view, logic, tests)
├── Agent 3: Build component-C (view, logic, tests)
└── Agent 4: WIRING & INTEGRATION
    - Import/export across components
    - Register routes, handlers
    - Verify end-to-end flow
    - Run integration tests
```

This agent doesn't build new features — it connects existing pieces and validates the integration.

#### Option 2: Mandatory Wiring Phase

After all agents report completion, add a sequential phase:

```
Phase 6: Agent Work Complete
Phase 6.5: WIRING & INTEGRATION (orchestrator or dedicated agent)
    - Check all imports/exports
    - Check all routes/handlers are registered
    - Check state flows end-to-end
    - Run integration tests
Phase 7: Report Complete
```

### The Integration Test Checklist

After wiring phase, verify:

- [ ] All components are importable from their modules
- [ ] All routes are registered in the router
- [ ] All event handlers are wired to UI elements
- [ ] All state mutations flow to the correct UI updates
- [ ] The full feature works from entry point to completion
- [ ] No console errors or missing imports
- [ ] Integration tests pass (not just unit tests)

### What NOT to Do

- **DON'T assume components that exist are connected.** Existence ≠ Integration.
- **DON'T skip integration tests.** Unit tests pass but the feature doesn't work.
- **DON'T have the last agent wrap up and leave.** Wiring is dedicated work, not a bonus.
- **DON'T trust "all agents reported done."** Test the full feature end-to-end.

### DO

- Assign a dedicated wiring agent (or phase) in EVERY multi-agent task
- Wiring agent's ONLY job is integration — no new feature building
- Verify all imports/exports, routes, handlers, state flows
- Run end-to-end integration tests before reporting task complete
- Document wiring checklist in task file Phase 6.5

---

## L063: STRUCTURAL ELIMINATION — SOLVE CATEGORIES, NOT INSTANCES

**Category:** First Principles / Meta
**Priority:** CRITICAL

### The Problem

When problems appear, the instinct is to fix each one individually — even with root cause analysis (L055), you trace ONE problem to its deepest root and fix it. But many problems share the same root: an architectural property that's ABSENT. Fixing them one at a time is infinite whack-a-mole against symptoms of the same structural gap.

### The Principle

**Don't fix problems. Ask: "What single architectural property, if present, would make this entire CATEGORY of problem structurally impossible?" Then add that property.**

This is the difference between:
- **Root cause analysis (L055):** Problem → trace down → find root → fix root → ONE problem gone
- **Structural elimination (L063):** Problem → zoom out → find the CATEGORY → find the single architectural absence that generates the category → fill it → the CATEGORY ceases to exist

Root cause analysis goes deep on ONE problem. Structural elimination goes wide from ONE solution.

### The Physics Analogy

Newton didn't solve "why do apples fall?" and then separately solve "why do planets orbit?" He found ONE law (gravity) and the entire category of "why do things move toward each other?" ceased to be a question. One structural truth eliminated infinite surface phenomena.

The discipline: when you encounter a problem, don't ask "what caused this?" — ask "what architectural property, if present, would make this AND every problem like it impossible?"

### Real Example From This Project

**The category:** "I can't see what the system is doing."
- Symptoms: Human asks "progress?" repeatedly. Orchestrator doesn't know agent status without pinging. Silent protocol violations go unnoticed. Dead agents aren't detected. Work happens but isn't recorded.
- Individual fixes: Add status commands, add polling, add logging, add heartbeats, add recording reminders.
- **Structural elimination:** Every state transition emits an observable event as a byproduct of operation. The CATEGORY "I can't see what's happening" becomes structurally impossible because the architecture makes all state visible without interrogation.

One architectural property (push-based observability) eliminated: progress opacity, silent failures, untracked work, dead agent blindness, protocol violation invisibility, cost opacity, post-compaction amnesia — all symptoms of the same structural absence.

### Another Example: Performance (L056/L057)

**The category:** "The system is slow."
- Individual fixes: Profile → optimize hot path → cache results → add SIMD → parallelize.
- **Structural elimination:** Choose identity-preserving data structures + incremental computation at architecture time. The CATEGORY "things are slow" becomes structurally impossible because the architecture never does unnecessary work.

L056/L057 are structural elimination applied to performance. L063 is the general principle.

### The Test

When you encounter a problem:

1. **Don't fix it yet.** Ask: "What other problems exist that feel similar?"
2. **Find the category.** What do these problems have in common?
3. **Find the absence.** What architectural property, if present, would make the entire category impossible?
4. **Add the property.** One structural addition. The category vanishes.

If your proposed solution fixes ONE instance but the category survives, you haven't found the structural elimination yet.

### The Hierarchy

| Level | What It Does | Scope |
|-------|-------------|-------|
| Bug fix | Fix one symptom | 1 problem |
| Root cause (L055) | Fix deepest cause of one problem | 1 problem permanently |
| **Structural elimination (L063)** | Add architectural property that makes a category impossible | Entire category (∞ problems) |

### DO

- When you see a problem, zoom out to the CATEGORY before fixing the instance
- Ask "what architectural property is ABSENT?" not "what caused this?"
- Look for the ONE addition that eliminates infinite symptoms
- Recognize when multiple "separate" bugs are symptoms of the same structural gap
- Apply this to every domain: observability, performance, reliability, correctness

### DON'T

- Fix individual problems when they're symptoms of a missing architectural property
- Trace root cause of ONE problem without asking "is this root cause shared with others?"
- Add individual mitigations (logging, polling, caching) when a structural property would eliminate the need
- Confuse "comprehensive fix" with structural elimination — fixing all 10 bugs individually is not the same as adding the property that makes all 10 impossible

### The Rule

**When you encounter a problem, don't fix it. Find the category it belongs to. Find the single architectural property whose absence generates the entire category. Add that property. One structural addition eliminates the category — not by fixing each instance, but by making them structurally impossible. Root cause analysis traces one problem deep. Structural elimination traces one solution wide.**

---

## L064: Never Dismiss a Violation Based on Current Data — Always Test Against Adversarial Extreme Scale {#l064-adversarial-extreme-scale}

### Context

After Task 196, investigation agents assessed whether workflow step batching mattered. The agent analyzed current seed data: "81% of actions have 1-2 steps, so batching doesn't matter." This was accepted and reported to the user as "not a real violation."

The user correctly called this out: "I literally just told you we would have 2354576876435423564758 nodes, you think it would always remain as 1-2 steps???" The dismissal was based on CURRENT data, not ARCHITECTURAL truth. At adversarial scale, users will create actions with thousands of steps, entities with hundreds of bindings, and workflows of arbitrary complexity.

### The Rule

**When evaluating whether a performance or architectural violation matters, NEVER reason from current seed data.** This platform will run on iOS, Android, desktop, AR/VR, smart glasses, and future devices with billions of nodes and arbitrarily complex user-created content. The question is NEVER "does current data trigger this?" but rather "at 10^9 nodes with adversarial complexity, does this architectural property hold?"

If the answer is "it breaks at scale," it's a violation NOW — fix the architecture NOW. Current simplicity is not evidence of future simplicity. Users will create things we never imagined. The entire EEAF system exists to let users build ANYTHING — that means our performance architecture must handle ANYTHING.

### The Failure Pattern

```
Agent: "81% of current actions have 1-2 steps. Batching doesn't matter."
         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
         This is testing against SEED DATA, not ARCHITECTURE.

Correct: "Can a user create an action with 10,000 steps? YES (EEAF allows it).
          Does our architecture handle this? NO (sequential loop, no batching).
          Therefore: VIOLATION. Fix it."
```

### The Test

For every violation assessment, ask these three questions:

1. **Can a user create the adversarial case?** If EEAF allows it, assume they WILL.
2. **At 10^9 nodes with max-complexity user data, does the architecture hold?** If no → violation.
3. **Is the dismissal based on current data or architectural truth?** If current data → L064 violation.

### DO

- ALWAYS test architectural properties against adversarial extreme scale (10^9 nodes, thousands of bindings, arbitrarily complex user-created actions)
- When evaluating any architecture decision, ask "at 10^9 nodes with adversarial user-created complexity, does this hold?"
- Assume users will create the worst case — EEAF is designed for unrestricted creativity
- Reason from architectural capabilities (what CAN happen), not current data (what currently exists)

### DON'T

- NEVER dismiss a violation because current seed data doesn't trigger it
- NEVER say "most actions have 1-2 steps so batching doesn't matter" — users will create actions with 10,000 steps
- NEVER say "current tree has 76 nodes so O(n) is fine" — trees will have millions of nodes
- NEVER use frequency analysis of existing data to dismiss architectural violations
- NEVER confuse "not yet triggered" with "not a problem"

---

## L065: Zero Inline Styling — All Visual Properties Through UI Components

**Category:** UI Architecture
**Priority:** CRITICAL

### The Problem

When developers use raw `className` props, Tailwind classes, or inline `style` attributes directly in feature components, the visual layer becomes fragmented. Every component becomes a snowflake with its own styling decisions. The design system cannot evolve because changes must be hunted across hundreds of files instead of applied at one canonical source.

```tsx
// ❌ WRONG — inline styling scattered across feature code
<div className="bg-white/5 border border-white/10 rounded-lg p-4">
  <h2 className="text-sm font-semibold text-white/90">Title</h2>
  <p className="text-xs text-white/50">Description</p>
</div>
```

This causes:
- Inconsistent spacing, colors, typography across the UI
- Impossible to theme or rebrand — must find-and-replace across entire codebase
- Design tokens have no enforcement mechanism — developers bypass them freely
- Visual regressions from one-off class overrides that conflict with the design system

### The Rule

**ALL visual properties MUST flow through `ui/` component props.** Feature code NEVER uses raw HTML elements (`<div>`, `<span>`, `<p>`, `<h1>`) or raw `className`/`style` attributes. The `ui/` barrel export is the SOLE interface between feature code and the design system.

```tsx
// ✅ CORRECT — all styling through component props
<Card variant="nested" padding="sm">
  <Text variant="heading" weight="semibold">Title</Text>
  <Text variant="body-xs" color="subtle">Description</Text>
</Card>
```

### The Architecture (3-Layer CSSOT)

```
Layer 1: global.css        → CSS custom properties (--color-*, --space-*, --radius-*)
Layer 2: tailwind.config.ts → Maps CSS vars to Tailwind tokens (colors.surface, spacing.*)
Layer 3: ui/ components    → CVA variants consume Tailwind tokens via className internally
                             Feature code ONLY sees component props (variant, size, color)
```

Feature code touches Layer 3 ONLY. Layers 1-2 are implementation details of the design system.

### The Test

**"Does any feature component import from Tailwind, use raw className, or render a raw HTML element?"**
- If YES → L065 violation. Wrap in a `ui/` component or use existing component props.
- If NO → Compliant.

### DO

- Use `<Text variant="heading">` not `<h2 className="text-sm font-semibold">`
- Use `<Card variant="nested">` not `<div className="bg-white/5 rounded-lg">`
- Use `<Badge variant="success">` not `<span className="bg-green-500/20 text-green-300">`
- Use `<Icon icon={AlertCircle} color="error">` not raw `<AlertCircle className="text-red-400 w-4 h-4" />`
- Create new `ui/` components when no existing component fits — keep them generic and first-principles
- Import missing primitives from Radix UI into `ui/` with CVA wrapper

### DON'T

- NEVER use raw `<div>`, `<span>`, `<p>`, `<h1>`, `<button>` in feature code — always use `Card`, `Text`, `Button`, etc.
- NEVER pass `className` to override component styling — if the variant doesn't exist, ADD it to the component
- NEVER use inline `style` attributes
- NEVER import Tailwind classes directly in feature components
- NEVER create one-off styled wrappers outside `ui/` — if it's reusable, put it in `ui/`

---

## L066: UI Component Firewall — `ui/` Barrel Is the Sole Interface to the Design System

**Category:** UI Architecture
**Priority:** CRITICAL

### The Problem

Without a strict boundary, design system primitives leak into feature code through multiple import paths. Some components import from Radix directly, others from Lucide, others from custom files scattered across the tree. Each import path carries different styling assumptions, creating visual inconsistency that compounds over time.

### The Rule

**The `frontends/web/src/components/ui/` barrel export (`index.ts`) is the ONLY import path for design system primitives.** All feature components import from `../../ui` (or appropriate relative path). If a primitive doesn't exist in `ui/`, it must be ADDED there first — Radix import → CVA wrapper → barrel export → feature import.

```tsx
// ✅ CORRECT — single import path
import { Button, Card, Text, Badge, Icon, Tabs, TabsTrigger, TabsContent } from '../../ui';

// ❌ WRONG — bypassing the ui/ firewall
import { Button } from '@radix-ui/themes';
import { AlertCircle } from 'lucide-react';  // Only OK inside ui/Icon component
```

### The Process for New Primitives

1. Need a `<Tooltip>` in feature code? Check `ui/index.ts` — does it exist?
2. If NO → create `ui/tooltip/Tooltip.tsx` with CVA variants
3. Export from `ui/index.ts`
4. Import in feature code from `../../ui`

Every primitive goes through this pipeline. No exceptions. No "just use Radix directly for now."

### DO

- Import ALL UI primitives from the `ui/` barrel
- Add new primitives to `ui/` when needed — keep generic, first-principles
- Wrap Radix components in CVA-styled `ui/` components before use
- Keep `ui/` components zero-business-logic — pure visual primitives

### DON'T

- NEVER import Radix, Lucide, or other UI libraries directly in feature components
- NEVER create visual primitives outside `ui/` — if it renders pixels, it belongs in `ui/`
- NEVER duplicate a `ui/` component's logic in feature code because the variant doesn't exist yet
- NEVER say "for now just use Radix directly" — that is an L029 violation applied to UI architecture

---

## L067: USER REPETITION IS A STRUCTURAL SIGNAL — THE SYSTEM IS LEAKING {#l067-repetition-is-structural-signal}

**Category:** System Design / Meta
**Priority:** CRITICAL

### The Problem

The human keeps repeating the same instructions across sessions: "follow the automated protocol", "use the templates", "spawn agents don't do it yourself." They shouldn't have to. Every repeated instruction is evidence that the system lacks a structural property that would make the instruction unnecessary.

**Root cause chain (L055):**
1. **Why does the user repeat instructions?** → They don't trust the system will do it automatically.
2. **Why don't they trust it?** → Because it HAS failed — the orchestrator has done agent work itself, skipped protocol steps, used Task tool instead of TeamCreate.
3. **Why did those failures happen?** → The protocol is written in CLAUDE.md as text rules, not enforced by hooks.
4. **Why isn't it hook-enforced?** → Nobody created the enforcement hooks yet.
5. **Deepest root:** Text rules in CLAUDE.md are not structural enforcement. Hooks are.

### The Rule

**If a user gives the same instruction more than once across sessions, the system is broken.** Repetition is a signal — it means a structural property is ABSENT. The correct response:

1. **Detect** — recognize the repetition (hook, memory check, or AI self-awareness)
2. **Trace** — L055: why does this instruction need to be said at all?
3. **Eliminate** — L063: add the structural property that makes the instruction unnecessary (hook, guard, default config)
4. **Record** — save the pattern so it never regresses

### The Two Memory Systems

**AI Memory** (things Claude needs to remember): `.ai-orchestra/projects/{project}/memories/MEMORY.md`, `.claude/memories/meta-lessons.md`
**Human Memory** (things the user shouldn't have to remember): These are the STRUCTURAL ENFORCEMENT hooks. If a user has to remember "always use the automated protocol" — that's a system flaw, not a human memory issue. The system should make the wrong thing impossible.

### The Structural Test

For any instruction the user gives:
- **Can it be made unnecessary by a hook?** → Create the hook.
- **Can it be made unnecessary by a default config?** → Set the default.
- **Can it be made unnecessary by removing an option?** → Remove the bad option.
- **Can't be made structural?** → Save it in CLAUDE.md with maximum weight. But always prefer structural enforcement.

### DO

- Treat every repeated user instruction as a BUG REPORT against the system
- Create enforcement hooks that make protocol violations structurally impossible
- Track patterns of repetition in project memory
- Default to the 1000x path — never require the user to ask for it

### DON'T

- NEVER require the user to remember and repeat protocol instructions
- NEVER have text-only rules that could be hook-enforced instead
- NEVER dismiss repetition as "the user is just being careful" — they're being careful because the system failed them before
- NEVER treat "remind me" as the solution — the solution is making reminders unnecessary

---

## L068: READ THE CODEBASE BEFORE WRITING TASK FILES — UNDERSTAND HOW IT WORKS, THEN USE THAT PATH {#l068-read-codebase-before-task-files}

**Category:** Architecture / Process
**Priority:** CRITICAL — NUCLEAR

### The Problem

Task 209 (Entity Editor) proposed adding CRUD functions, operator registries, validation functions, and editor entity types — all of which either ALREADY EXISTED in the codebase or BYPASSED the canonical patterns the codebase uses. The orchestrator had JUST completed Task 208 using those exact patterns and STILL wrote a task file that violated them. The orchestrator did not read the codebase before writing the task.

This is not about one specific pattern (`_transact`). This is the UNIVERSAL lesson: **If a codebase does X through path Y, you use path Y. You don't invent path Z.** You must UNDERSTAND how the codebase works BEFORE you propose ANY changes.

**Root cause chain (L055):**
1. **Why did agents write wrong code?** → The task file told them to.
2. **Why was the task file wrong?** → The orchestrator didn't read the codebase before writing it.
3. **Why didn't the orchestrator read the codebase?** → It assumed it knew the patterns from context summaries instead of READING THE ACTUAL CODE.
4. **Why did assumptions fail?** → Context summaries lose critical detail. The codebase has canonical paths for reads (send_query → SharedWorker), writes (_transact workflow_steps → workflow engine), and search (existing functions in persistence-wasm). None of this was verified.
5. **Deepest root:** The orchestrator wrote a task file from memory/assumptions instead of from codebase evidence. L049 (grep before claiming) and L053 (investigation-complete) exist precisely to prevent this, and BOTH were violated.

### The Rule

**Before writing ANY task file, the orchestrator MUST:**

1. **READ the target crate/module code** — not summaries, not memories, THE ACTUAL CODE
2. **IDENTIFY the existing canonical paths** — how does the codebase currently do reads? writes? searches? discovery?
3. **VERIFY the proposed work uses those paths** — if the codebase writes through workflow_steps, your task writes through workflow_steps. If the codebase searches through send_query, your task searches through send_query.
4. **CHECK if the functionality already exists** — grep for it (L049). If `search_entities_by_query()` already exists, you don't add a new search function.
5. **VERIFY against Physics vs Society** — does the task add Society vocabulary to Physics crates? REJECT.

If you skip ANY of these steps, you will write a task file that produces garbage code that must be reverted.

### The Universal Test

Ask: **"Does this task use the same patterns and paths the codebase already uses for this operation?"**

- If YES → Proceed.
- If NO → The task is wrong. Rewrite it to use the existing patterns.
- If UNSURE → You haven't read the codebase. READ IT.

### Specific Canonical Paths in Architect

| Operation | Canonical Path | WRONG Alternative |
|-----------|---------------|-------------------|
| Database writes | `_transact` workflow_steps → workflow engine | Direct CRUD WASM functions |
| Database reads | `send_query()` → SharedWorker transport | New query functions that bypass transport |
| Entity search | `search_entities_by_query()`, `find_entities_by_type()` | New search functions that duplicate these |
| Entity loading | `load_eeaf_entity()`, `load_eeaf_entities_batch()` | New load functions that duplicate these |
| Type discovery | `load_type_registry()` | New registry in Rust code |

### DO

- ALWAYS read the actual target crate code before writing task files
- ALWAYS identify existing canonical paths for every operation your task proposes
- ALWAYS grep for existing functionality before proposing new functions (L049)
- ALWAYS verify task files against Physics vs Society before spawning agents
- ALWAYS use the codebase's existing patterns — if it uses path Y, you use path Y

### DON'T

- NEVER write a task file from memory or context summaries — READ THE CODE
- NEVER propose new functions without checking if they already exist
- NEVER create alternative paths for operations the codebase already handles
- NEVER bypass canonical patterns (workflow engine for writes, SharedWorker transport for reads)
- NEVER approve a task file from a previous session without RE-VERIFYING against the codebase
- NEVER assume you "know how it works" — verify by reading, every time

---

## L069: FIND THE GENERATIVE PRIMITIVE, NOT THE SPECIFIC SOLUTION {#l069-find-the-generative-primitive}

**Category:** Architecture / First Principles
**Priority:** CRITICAL

### The Problem

During AI Command Center development, we designed 6 separate tasks (0077-0086) that all had the same shape:

| Task | What it does | Shape |
|------|-------------|-------|
| 0077 | Shadow observer — files ideas/memory/bugs | Receive message → process → file output |
| 0080 | Conversation replay — batch extract patterns | Receive message → process → file output |
| 0081 | Contradiction detector — compare against knowledge | Receive message → process → file output |
| 0084 | Auto-lesson generator — detect frustration | Receive message → process → file output |
| 0085 | Session debrief — summarize at end | Receive message → process → file output |
| 0086 | Multi-project router — fan out by project | Receive message → process → route output |

All 6 are **message stream processors**. Each independently intercepts the chat stream, does its thing, and files output somewhere. Building them as 6 separate features means 6 separate interceptors, 6 separate lifecycles, 6 maintenance burdens.

**Root cause chain (L055):**
1. **Why are we building 6 separate features?** → Each solves a different problem.
2. **Why do they look the same?** → They all process the same input (chat messages) with different logic.
3. **Why are we building separate interceptors?** → We designed each feature in isolation.
4. **Why did we design in isolation?** → We didn't zoom out to see the shared shape.
5. **Deepest root:** We jumped to specific solutions before finding the generative primitive that all 6 are instances of.

The generative primitive is an **event bus** — a pub/sub message stream where every chat message is an event published to N subscribers. The router, observer, detector, replayer, debrief generator, and lesson generator are all just different subscriber configurations on the same bus.

### The Rule

**Before building a specific solution, ask: "What is the deepest primitive that would make this solution AND many other solutions just emergent configurations of the same thing?"**

- **L055** traces one problem deep to its root cause.
- **L063** traces one solution wide to eliminate a category.
- **L069** traces one shape deep to the generative primitive that spawns an entire design space.

If you're designing 3+ features that share the same shape, you're not at the primitive yet. The features are INSTANCES. The primitive is the GENERATOR.

### The Test

Ask: **"If I build this one primitive, do all N features become just subscriber/configuration/plugin registrations instead of separate implementations?"**

- If YES → You found the generative primitive. Build THAT.
- If NO → The features don't actually share a shape, or you haven't found the right abstraction yet.

### Properties of a True Generative Primitive

1. **Model-agnostic** — subscribers can use any AI model (Claude, GPT, Gemini, Haiku, local) or no AI at all (regex, bash script)
2. **Provider-agnostic** — the bus doesn't know or care what processes events
3. **Schedule-agnostic** — realtime, batch, end-of-session, conditional are subscriber configs, not architectural choices
4. **Infinitely extensible** — adding a new processor is registering a subscriber, not modifying the bus
5. **Physics, not Society** — the bus is universal event routing (Physics). What each subscriber does is convention (Society).
6. **Closed under composition** — any combination of the primitive's operations (nesting, self-reference, forking, merging, aggregation) produces valid behavior without new code. The primitive's operation set is self-consistent under arbitrary composition.

### The Proof: 6 Tasks → 1 Primitive + 6 Configs

**Before L069:**
- Task 0077: Build shadow observer (3 agents, chat middleware, classification engine, filing)
- Task 0080: Build replay agent (1 agent, transcript processing, extraction)
- Task 0081: Build contradiction detector (1 agent, comparison engine, notification)
- Task 0084: Build auto-lesson generator (1 agent, detection, drafting, approval)
- Task 0085: Build session debrief (1 agent, summary generation, filing)
- Task 0086: Build multi-project router (4 agents, classifier, multiplexer, session manager, aggregator)
- **Total: 11 agents across 6 separate features**

**After L069:**
- Task 0086 (redesigned): Build the Chat Event Bus (the generative primitive)
- Tasks 0077, 0080, 0081, 0084, 0085: Each becomes a subscriber config on the bus
- **Total: 1 primitive + N subscriber registrations**

### Connection to Other Lessons

| Lesson | Relationship |
|--------|-------------|
| L055 | Traces one problem deep → L069 traces one SHAPE deep |
| L063 | Eliminates categories by adding properties → L069 finds the primitive that generates the entire design space |
| L056 | "Change the computational model" → L069 is the meta-version: change the DESIGN MODEL from N features to 1 primitive + N configs |
| L057 | "Performance is structural" → A bus with N subscribers is O(1) architecture. N separate interceptors is O(N) architecture. |

### Verification Protocol: Adversarial Combinatorial Explosion (2026-03-09)

A primitive is only truly generative if every possible *composition* of its own operations — including the most extreme, hostile, absurd combinations — emerges as a free property of the design, requiring ZERO new code. If ANY adversarial combination requires a special case, the primitive is incomplete — you haven't found bedrock yet.

**The Clay vs LEGO distinction:** True primitives are like clay — they can morph into anything because their composability is unbounded. A finite feature set is like LEGO — impressive combinations, but you hit the wall when your shape doesn't match any brick. L069 verification is the test that distinguishes clay from LEGO.

**The universal adversarial test protocol:**

1. **Identify the primitive's operation set for your domain.** Every domain has different operations — the adversarial combinations are domain-specific, but the TEST is universal: compose every operation against every other operation, including against itself, in the most hostile ways the domain allows.

2. For each combination: does the architecture handle it as emergent behavior from the same small set of operations? Or does it need a new code path?

3. If ANY combination needs new code → you found the missing structural property. Add it, then re-run the full combinatorial test.

4. The test passes when you cannot invent a combination that breaks it — not because you stopped trying, but because the structure makes failure structurally impossible.

**The closure test:** A truly generative primitive's operation set is *closed under composition* — combining any two valid operations produces another valid operation, never an error or special case. This is the mathematical definition of "clay." If `compose(op_A, op_B)` ever requires `if (op_B === special_case)`, the set is not closed — it's a finite feature list.

**Domain-specific example — template/entity systems:** The operations in this domain include nesting, self-reference, forking, merging, deletion+resurrection, aggregation, duplication, cross-referencing, and partial application. A generative template primitive handles templates within templates within templates (∞), forked templates merged back together, deleted templates resurrected from history, templates that are aggregations of other templates — all as emergent behavior from the same operations, zero special cases.

**Domain-specific example — the 8 EEAF primitives** (`_transact`, `_databaseRead`, `_journalAppend`, `_execute`, `_callExternal`, `_schemaWrite`, `_secretAccess`, `_embodiment`): The operations in this domain are the 8 primitives themselves. The adversarial test: any composition (a workflow that transacts, then calls external, then runs WASM on the result, then transacts again, nested inside another workflow doing the same) requires zero new code. The primitive set is closed under composition. No combination of these 8 operations can produce a situation that demands a 9th operation or a special-case handler.

**How to apply in YOUR domain:** (1) List every operation your primitive exposes. (2) Compose each operation with itself (A∘A), with every other operation (A∘B), and with chains of arbitrary length (A∘B∘A∘C∘...). (3) Invent the most adversarial, hostile, absurd combinations specific to your domain — the ones that feel like they "shouldn't" work. (4) If any of them need new code, the primitive is incomplete.

### DO

- ALWAYS look for shared shapes across 3+ features before building any of them
- ALWAYS ask "what is the primitive that generates all of these as configurations?"
- ALWAYS verify the primitive is model-agnostic, provider-agnostic, and schedule-agnostic
- ALWAYS build the primitive FIRST, then register features as subscribers
- ALWAYS check if your "new feature" is actually a new subscriber on an existing bus
- ALWAYS run the adversarial combinatorial test before declaring a primitive "generative" — identify the domain's operations, compose every operation against every other (including itself), in the most hostile combinations the domain allows
- ALWAYS verify closure under composition — `compose(any_op, any_op)` must produce valid behavior, never a special case

### DON'T

- NEVER build 3+ features with the same shape as separate implementations
- NEVER design features in isolation without checking if they share a common input/output pattern
- NEVER hard-wire model or provider choice into the primitive — those are subscriber configs
- NEVER build the subscribers before the bus exists — the bus is the foundation
- NEVER mistake "different logic" for "different architecture" — if the shape is the same, the architecture should be the same
- NEVER declare a primitive "generative" without running the adversarial combinatorial test for your domain — a primitive that handles 50 cases but breaks on the 51st is a feature set wearing a primitive's costume
- NEVER accept "well, nobody would actually do that" as an excuse for a failing adversarial test — if the architecture CAN'T handle it, the primitive is incomplete regardless of whether anyone WOULD do it
- NEVER apply another domain's adversarial operations verbatim to your domain — the TEST is universal (compose operations against themselves), but the OPERATIONS are domain-specific

### Clarification (2026-02-15)

**"Generic universal first-principles primitives" means primitives where adding ONE unlocks an ENTIRE CATEGORY of capabilities.** Examples:

- **Embodiment layer's 3 primitives** (compute, storage, network) → unlock ALL device interaction
- **`_callExternal`** → unlocks ALL external service integration (Whisper, MLX, YOLO, Stripe, OpenAI, etc.)
- **`NodeKind::Custom` in composition engine** → unlocks ALL custom rendering (terminals, video, 3D, pose estimation)

**The test:** "If I add this one primitive, does it unlock 1 capability, or 100, or 10,000?"

- If the answer is **1** → you're NOT at the generative primitive yet. Keep abstracting until one primitive unlocks the entire category.
- If the answer is **100+** → you found the generative primitive. Build THAT.

---

## L070: No Documentation Deletion Before Verified Replacement {#l070-no-doc-deletion-before-replacement}

**Category:** Knowledge Management / Architecture
**Priority:** CRITICAL

### The Problem

**Date:** 2026-02-15
**Trigger:** Task 0225 (Stale Docs Cleanup) proposed deleting documentation for API system, jobs/queues, sagas, and feature flags. Investigation revealed: sagas were never implemented, API inbound path had no replacement, jobs/queues replacement docs were incomplete. Deleting these docs would have destroyed the only specification of what needed to be built.

Documentation is the specification. When you delete it before the replacement exists, you lose the spec — and then nobody knows what to build. This is "burning the book."

### The Principle

Documentation serves two purposes:
1. **Records what exists** — how current systems work
2. **Specifies what should exist** — requirements for future systems

When architecture changes, some docs become "stale" (describe old systems). The instinct is to delete them. But if the replacement isn't built yet, deleting the doc destroys the ONLY record of what the replacement needs to do.

**Example:**
- Old doc: "The saga coordinator handles distributed transactions across services A, B, C with rollback on failure."
- New architecture: "EEAF workflows will replace sagas."
- Investigation: Saga coordinator was PLANNED but never implemented.
- If doc deleted: Nobody knows what a "saga" was supposed to do → replacement can never be correctly built.

### The Protocol

When any task proposes removing/replacing documentation:

**Step 1: For EACH section being removed, verify:**
- Does replacement code EXIST? (grep for it, read it, confirm it works)
- Is replacement DOCUMENTED? (file paths, function names, behavior)

**Step 2: Tag each section:**

| Tag | Meaning | Action |
|-----|---------|--------|
| ✅ **SAFE TO REMOVE** | Replacement code exists, is documented, verified working | DELETE this section |
| ⚠️ **GAP** | Replacement NOT yet built. This section IS the spec for what needs to be built. | DO NOT DELETE. Mark as "replacement pending" |
| 📝 **CLARIFICATION** | Feature was planned but never implemented. | Note explicitly. Don't claim it was "replaced" — it was never built. |

**Step 3: Only delete ✅ sections.** ⚠️ sections stay until their replacement is built and verified.

### The Test

Before deleting any doc section, ask:

**"If someone needs to build the replacement tomorrow, can they do it WITHOUT this doc?"**

- If NO → do not delete.
- If YES → tag ✅ SAFE and delete.

### Root Cause (L055)

1. **Why delete docs?** → They're "stale" (describe old architecture)
2. **Why are they stale?** → Architecture changed
3. **Why not update instead of delete?** → Replacement "will be built later"
4. **Why is "later" a problem?** → Nobody tracks what "later" means — the doc gets deleted, the replacement never gets built, the knowledge is lost forever
5. **Deepest root:** Deletion is irreversible knowledge destruction. The correct operation is ANNOTATE (mark stale, link to replacement) not DELETE. Only delete after replacement is verified.

### Anti-Pattern

```markdown
## ❌ WRONG: Delete Without Verification

Task: "Remove outdated API documentation — this is replaced by EEAF workflows"

Agent deletes:
- API routing documentation
- Request/response schemas
- Error handling specs
- Rate limiting rules

Result: Nobody builds the EEAF replacement because the spec of what it should do is gone.
```

### Correct Pattern

```markdown
## ✅ RIGHT: Tag, Verify, Then Delete

Task: "Audit API documentation — verify replacements exist or mark gaps"

Analysis:
- API routing: ⚠️ GAP — EEAF workflows exist but routing not implemented
- Request schemas: ✅ SAFE — EEAF entity types cover this, documented at crates/eeaf/schemas/
- Error handling: 📝 CLARIFICATION — was planned, never built, EEAF has different error model
- Rate limiting: ⚠️ GAP — no replacement exists

Actions:
- Delete "Request schemas" section (✅ SAFE)
- Keep "API routing" section, add note: "⚠️ REPLACEMENT PENDING: EEAF workflows will handle this. See task 0228."
- Update "Error handling" section: "📝 NOTE: This was never implemented. EEAF uses different error model (see error-envelope crate)."
- Keep "Rate limiting" section, add note: "⚠️ NO REPLACEMENT: EEAF does not yet have rate limiting. See investigation 057."
```

### Connection to Other Lessons

| Lesson | Relationship |
|--------|-------------|
| L029 (No Temporary Solutions) | "We'll build the replacement later" IS a temporary solution |
| L053 (Investigation-Complete) | Doc cleanup tasks must investigate what's built vs not |
| L063 (Structural Elimination) | This lesson structurally eliminates the category "lost knowledge from premature deletion" |
| L067 (Repetition is Signal) | If users keep asking "where did the docs for X go?" → the system leaked |

### DO

- ALWAYS tag every doc section being removed with ✅ SAFE, ⚠️ GAP, or 📝 CLARIFICATION
- ALWAYS verify replacement code EXISTS and WORKS before tagging ✅ SAFE
- ALWAYS keep ⚠️ GAP sections until replacement is built
- ALWAYS note 📝 CLARIFICATION when something was planned but never implemented
- ALWAYS create tasks for ⚠️ GAP sections that need to be built

### DON'T

- NEVER delete docs based on "this will be replaced by X" without verifying X exists
- NEVER assume old docs are "wrong" — they may be the only spec of what needs to be built
- NEVER delete sections just to "clean up" or "make the docs shorter"
- NEVER treat "architecture changed" as sufficient reason to delete — verify the replacement first
- NEVER confuse "stale" (describes old system) with "useless" (has no remaining purpose)

---

## L071: Code Without Migration = Locked Capability {#l071-code-without-migration-locked-capability}

**Date:** 2026-02-15
**Context:** Platform capabilities audit revealed multiple "fully wired" capabilities that lacked EEAF entities to exercise them. Code existed but users couldn't access it.

**The Problem:**
A Rust primitive that exists but has no EEAF entity exercising it is like a factory machine bolted to the floor but never turned on. The workflow primitives work, the composition engine renders, the plugin system executes — but without EEAF data configuring these capabilities, they are invisible to users.

**The Full Wiring Loop:**
1. Primitive exists in code (Physics)
2. SQL migration creates EEAF entities that exercise the primitive (Society configuration)
3. Tests verify the primitive works through the EEAF path
4. Visual rendering on screen confirms the user can see/use it
5. Capabilities document updated

Skip any step and the capability is locked.

**Specific Examples:**
- Building workflow primitives without connector entities → `_callExternal` has nothing to call
- Building composition engine renderers without scene tree entities → nothing appears on screen
- Building authentication MFA without MFA entity types → MFA exists in code but cannot be configured
- Building media ingestion types without media processing connector entities → can store metadata but can't process media

**This is the Architect-specific manifestation of dogfooding (L027):** if the platform is data-driven, then capabilities that aren't expressed in data don't exist for users.

**The Protocol:**
See `/Users/brianakhtar/dev/architect/docs/platform-capabilities-status/000-master-overview.md` for the Full Wiring Loop Protocol checklist.
See `.ai-orchestra/projects/architect/reference/architect-wiring-protocol.md` for the Architect-specific orchestration addendum.

### DO

- Create SQL migrations for every new primitive to complete the wiring loop
- Verify connector entities exist for every `_callExternal` integration
- Ensure scene tree entities exist for any composition engine renderer
- Update capabilities doc after completing the full wiring loop
- Test the capability through the EEAF path, not just in isolation

### DON'T

- Report a capability as "fully wired" without EEAF migrations exercising it — code without migration = locked
- Skip visual verification — if it doesn't render on screen, it's not done
- Assume users will "just create the entities" — ship the migrations that demonstrate the capability
- Treat code existence as task completion — the loop isn't complete until EEAF exercises it
- Skip the connector entity step for external integrations — `_callExternal` needs configuration

---

## L073: Machine-Readable, Self-Healing Processes {#l073-machine-readable-self-healing-processes}

**Date:** 2026-02-15
**Context:** User identified a universal architectural principle applicable to EVERY process system (quality gates, task tracking, auditing, deployment, investigation, memory management).

**The Principle:**

When you have ANY process — whether it's quality assurance, task lifecycle, investigation protocols, memory validation, or lesson enforcement — apply these 5 properties to make it structurally sound, transparent, and maintainable:

### 1. Machine-Readable: Formal Codes, Not Prose

Every state, check, and transition has a formal CODE, not prose descriptions.

**Bad (Prose-Only):**
```
Quality checks:
  - Code compiles OK
  - Tests pass
  - No obvious performance issues
  - Documentation looks reasonable
```

Nobody can parse this. What's "reasonable"? Violated?

**Good (Machine-Readable):**
```
SC01_BUILD_SUCCESS     ✓ if `cargo build --release` exit code 0
SC02_TESTS_PASS        ✓ if `cargo test --all` exit code 0, zero failures
SC03_CLIPPY_CLEAN      ✓ if `cargo clippy -- -D warnings` produces zero warnings
SC04_ARCHITECTURE      ✓ if audit-schema validation passes 39 checks
ESC_LEVEL_CRITICAL     = when SC01+SC02+SC03 pass but SC04 fails
ESC_LEVEL_WARNING      = when SC01+SC02 pass but SC03 fails
```

A JSON parser can extract every piece of information. An agent can evaluate deterministically.

### 2. Self-Healing: Escape Detection → Gate Patch → Category Sweep

When a defect escapes a gate (gets into production/main despite gate checks), the system has a PROCEDURE:

1. **Detect the escape:** "Bug found in production that should have been caught"
2. **Trace which gate should have caught it:** "SC04_ARCHITECTURE should have detected this"
3. **Patch the gate:** Add a new check to SC04 to detect this class of defect
4. **Sweep all prior instances:** Scan the entire codebase for the same category of defect

**Example:** Bug escapes: "Entity created with name=null but no validation check existed."
- Gate SC04 lacked a "entity_names_are_strings" check
- Add check: `SC04_ENT_NAMES: if all entity records have name: non-empty string`
- Sweep: Query DB for all entities with null/empty names from task history
- Category eliminated: This type of defect becomes structurally impossible

This is L063 (structural elimination) + L055 (deepest root) applied to process design.

### 3. Transparent: Visible Checks, Not Black Boxes

Every gate's checks are VISIBLE — not "6 checks", but the ACTUAL 6 checks with their codes, rule sources, and verification criteria.

**Bad (Black Box):**
```
Gate: Quality Audit
Status: PASS
Details: Passed all automated checks

[User has no idea what was actually checked]
```

**Good (Transparent):**
```
Gate: Quality Audit (SC04_ARCHITECTURE)
Status: PASS

Checks:
  SC04_LINT      ✓ PASS    | source: clippy rules + L059
  SC04_TYPES     ✓ PASS    | source: audit-schema.json (39 type checks)
  SC04_COVERAGE  ✓ PASS    | source: vitest coverage >80%
  SC04_WARNINGS  ✓ PASS    | source: zero unused imports

[User can see exactly what was checked, where rules came from, verification criteria]
```

### 4. Deterministic: Same Inputs → Same Outputs, Zero Judgment

Each check has explicit pass/fail criteria. No human judgment required at gates — even a zero-IQ agent can evaluate them.

**Bad (Human Judgment):**
```
Check: "Code quality looks good"
Evaluation: Subjective. "Looks good to whom?" Different humans decide differently.
```

**Good (Deterministic):**
```
Check SC03_CLIPPY_CLEAN:
  Run: cargo clippy -- -D warnings
  Pass if: exit code 0 AND stderr is empty
  Fail if: exit code non-zero OR stderr contains warning
  No judgment needed. Zero-IQ bot can evaluate.
```

### 5. Procedural: Sequential Gates, No Skipping

Step-by-step execution order. Each gate must pass before the next begins. No conditional paths, no "we'll check later", no skipping.

**Bad (Non-Procedural):**
```
Task completion flow:
  1. Write code
  2. (Optional) Run tests
  3. (Maybe) Check linting
  4. (If time) Update docs
  5. Commit when ready
```

Agents skip steps. Users forget. Processes become inconsistent.

**Good (Procedural):**
```
Task completion flow (mandatory sequence):
  1. Write code
  2. Run tests → SC01_TESTS_PASS required to proceed
  3. Lint → SC03_CLIPPY_CLEAN required to proceed
  4. Architecture audit → SC04_ARCHITECTURE required to proceed
  5. Update docs → automatic check, blocks if docs don't exist
  6. Commit → only after all 5 gates pass
  7. Merge → only after integration tests pass

No skipping. No "optional". Sequence is enforced by automation.
```

### The Generative Primitive (L069 Application)

These 5 properties are the **generative primitive** for ALL quality systems. Apply them universally:

| System | Machine-Readable | Self-Healing | Transparent | Deterministic | Procedural |
|--------|---|---|---|---|---|
| Quality gates | ✓ SC01-SC04 codes | ✓ escape detection | ✓ visible checks | ✓ zero judgment | ✓ sequential gates |
| Task tracking | ✓ SC status codes | ✓ escape detection when blockers ignored | ✓ task state visible | ✓ state machine enforced | ✓ phase sequence |
| Investigation | ✓ INV codes (INV_NNN) | ✓ detection of missing investigations, auto-file | ✓ investigation templates visible | ✓ protocol steps | ✓ root cause → fix → verify |
| Memory system | ✓ MEM codes per tier | ✓ stale memory detection | ✓ memory indexes visible | ✓ validation rules | ✓ capture → validate → store → retrieve |
| Lesson enforcement | ✓ L001-L073 codes | ✓ hook detects violation, creates task to patch lesson | ✓ lesson rules in JSON | ✓ regex evaluation | ✓ detect → file → fix → propagate |
| Deployment | ✓ DEP status codes | ✓ rollback if health checks fail | ✓ health checks visible | ✓ thresholds explicit | ✓ stages: deploy → check → verify → complete |

The pattern is identical across ALL systems. Build it once as a meta-framework, configure it for each domain.

### Proof: The Capabilities System

The Architect platform's capabilities tracking system (audit-schema.json + ESC codes) is the proof-of-concept:

- **Machine-Readable:** 10 categories, 39 checks, each with formal codes (P01-P13, SC01-SC39, ESC-001...)
- **Self-Healing:** When a capability audit finds a gap, the fix is: add new check to schema, re-audit, all prior instances caught
- **Transparent:** Users can see the exact 39 checks, understand what each means, trace each to source (crate, migration, test, UI)
- **Deterministic:** Each check is a predicate — `(boolean, reason)`. No judgment. Run audit script → get matrix of results
- **Procedural:** Audit runs in phases: Build → Inventory → Cross-Reference → Validate → Report. Each phase blocks on prior phase

Result: 90 sub-checks organized into 5 hierarchies. Users can see exactly which capabilities are wired end-to-end, which are missing components, which are 100% complete. No ambiguity. No "is this ready?" questions.

### Connection to Other Lessons

| Lesson | Connection |
|--------|-----------|
| L063 (Structural Elimination) | Self-healing eliminates entire categories of escaped defects by making them structurally impossible |
| L069 (Generative Primitive) | The 5 properties ARE the primitive; every process is a configuration of this primitive |
| L055 (Deepest Root) | Deepest root for "processes fail silently" is: no machine-readable checks, no escape detection, no transparency |
| L044 (Machine-Readable) | Applied at process level: formal codes over prose descriptions |
| L067 (Repetition is Signal) | If user repeats "run the audit" → system lacks procedural enforcement; fix by automating the procedure |

### DO

- Apply the 5 properties (machine-readable, self-healing, transparent, deterministic, procedural) to EVERY system
- Use formal codes (SC01, ESC-001, etc.) for every check and status, never prose-only
- Design self-healing by creating escape detection procedures when defects are found
- Make all checks visible and queryable, never hide them in black boxes
- Enforce step-by-step procedures with no conditional skipping
- When designing a new process system, verify all 5 properties before launch

### DON'T

- Leave processes as prose-only without machine-readable codes and deterministic checks
- Create gates that lack escape detection procedures for defects that slip through
- Hide gate logic in "magic" that users can't inspect or understand
- Allow human judgment at gates — every check must have explicit pass/fail criteria
- Let processes branch or skip steps — make sequence procedurally mandatory

---

## L074: Bash for Bulk Mechanical Edits, Agents for Reasoning {#l074-bash-for-bulk-mechanical-edits}

**Date:** 2026-02-18
**Context:** User observed orchestrator spawning an agent to edit 52 files one by one when a single `sed` command would have completed the same transformation in seconds. The agent was making identical mechanical changes (not per-file reasoning) across all files.

**The Principle:**

Match the tool to the task shape. There are two fundamentally different kinds of multi-file edits:

| Task Shape | Right Tool | Why |
|---|---|---|
| **Mechanical** — same transformation across all files, expressible as regex | `sed`, `grep`, bash one-liner | Executes in seconds, zero token cost, zero agent overhead |
| **Reasoning** — requires reading context, making per-file decisions, understanding code structure | Agent (builder/general-purpose) | Needs judgment that a regex can't express |

### The L055 Chain (Why This Matters)

1. **Why was the edit slow?** → Agent opened and edited files one by one
2. **Why one by one?** → Agent tool (Edit) operates on single files per call
3. **Why use the Edit tool?** → The orchestrator spawned an agent instead of using bash
4. **Why spawn an agent?** → Didn't distinguish mechanical from reasoning tasks
5. **Why no distinction?** → **Deepest root: No decision framework for tool selection on bulk edits**

### The Decision Test

Before spawning an agent for multi-file edits, ask:

**"Can I express this transformation as a single regex substitution that applies identically to every file?"**

- **YES** → Use `sed -i '' 's/old/new/g' file1 file2 ...` or `find . -name '*.ts' -exec sed -i '' 's/old/new/g' {} +`
- **NO** (different changes per file, context-dependent decisions) → Spawn an agent

### Examples

**Mechanical (use bash):**
- Rename an import: `sed -i '' 's/from "old-path"/from "new-path"/g'`
- Update a function signature across all callers
- Fix a consistent typo in 50 files
- Change a type name: `sed -i '' 's/OldType/NewType/g'`
- Add/remove a consistent import line

**Reasoning (use agent):**
- Refactoring logic that differs per file
- Adding error handling where each call site has different context
- Updating API calls where parameters vary per usage
- Any edit where you'd need to read surrounding code to decide what to write

### Cost/Time Comparison

| Approach | 52-file mechanical edit |
|---|---|
| `sed` one-liner | ~0.5 seconds, 0 tokens |
| Agent (Edit tool × 52) | ~3-5 minutes, ~50K+ tokens |

That's a 300-600x difference in time and infinite difference in cost for identical output.

### Connection to Other Lessons

| Lesson | Connection |
|---|---|
| L056 (Change Computational Model) | Same principle — don't optimize the agent's file-editing speed, eliminate the agent entirely when regex suffices |
| L063 (Structural Elimination) | The category is "spawning agents for non-reasoning tasks." The structural fix: a decision test before agent spawn |
| L069 (Generative Primitive) | `sed`/`grep` ARE the primitive for mechanical text transformation. Agents are a different primitive for reasoning. Using the wrong primitive for the task shape is always wasteful |

### DO

- Ask "is this a regex or a judgment call?" before every multi-file edit
- Use `sed -i '' 's/pattern/replacement/g'` for identical transformations across files
- Use `find . -name '*.ext' -exec sed ...` for recursive bulk edits
- Reserve agents for edits requiring per-file context and decision-making
- Combine: use bash for the mechanical bulk, then spawn an agent only for the files needing judgment

### DON'T

- Spawn an agent to make the same regex-expressible edit across 50+ files
- Default to agents just because "there are many files to change"
- Use agents as glorified find-and-replace engines
- Forget that bash commands execute in parallel across all files while agents are sequential

---

## L075: Never Offer "Proceed With Known Violation" as an Option {#l075-never-offer-proceed-with-violation}

**Date:** 2026-02-18
**Context:** An AI agent identified Society leakage (hardcoded `text_value:` prefix coupling) in a plan, then asked the user: "Do you want me to (1) fix the Society leakage, or (2) proceed as-is with the understanding it's a known coupling to address later?" The user was rightfully frustrated — option 2 is asking permission to write bad code.

**The Principle:**

If you identify a violation, the only valid action is to fix it. Presenting "keep the violation" as a choice is itself a violation of L029 (no temporary solutions) and L048 (always design the 1000x solution). The moment you recognize something is wrong, you already know the answer.

### The L055 Chain (Why This Matters)

1. **Why did the user get a bad option?** → Agent presented "proceed as-is" as a legitimate choice
2. **Why present it?** → Agent treated the violation as optional, a "nice to have" fix
3. **Why treat it as optional?** → Agent confused "I identified this" with "the user should decide if it matters"
4. **Why confusion?** → Agent defaulted to deferring architectural decisions to the user
5. **Why defer?** → **Deepest root: No rule explicitly stating that identified violations are NOT optional.** The agent interpreted "ask the user for preferences" broadly enough to include "ask if they want correct code."

### The Decision Test

When you identify a violation during planning or implementation, ask:

**"Is this a preference (multiple valid approaches) or a violation (one correct answer)?"**

| Situation | Type | Action |
|---|---|---|
| Society leakage in code | **Violation** | Fix it. No question. |
| SSOT breach (two sources of truth) | **Violation** | Fix it. No question. |
| L029 temporary solution detected | **Violation** | Fix it. No question. |
| Which of two valid architectures to use | **Preference** | Ask the user. |
| Where to place a new file | **Preference** | Ask the user. |
| Naming conventions for new types | **Preference** | Ask the user. |

**Violations have one correct answer — the fix.** Preferences have multiple valid answers — ask.

### What "Asking" Looks Like When It's Wrong

These are all L075 violations:

- "Should I fix the Society leakage or proceed as-is?"
- "Option 1: Correct architecture. Option 2: Simpler version for now."
- "We could address this later if you prefer."
- "This is a known issue — do you want me to fix it in this task?"
- "The ideal solution would be X, but we could also just Y."

Every one of these frames incorrect code as a legitimate choice. The user should never be put in the position of choosing between right and wrong architecture — that's the agent's job.

### What To Do Instead

When you identify a violation during planning:

1. **State the violation** — what's wrong and why (cite the rule)
2. **State the fix** — what the correct architecture is
3. **Update the plan** — incorporate the fix
4. **Move on** — no question, no option, no "alternatively..."

Example: "Found Society leakage: `text_value:` prefix hardcoded in the config parser. This couples the parser to a specific naming convention. Fix: add `state_key` to `TextInputConfig` and read from scene snapshot generically. Updated the plan."

### Connection to Other Lessons

| Lesson | Connection |
|---|---|
| L029 (No Temporary Solutions) | "Proceed as-is" IS a temporary solution — you're deferring the fix |
| L048 (Always 1000x) | Offering a non-1000x option means you designed it but chose not to use it |
| L053 (Spec Correctness) | A plan with a known violation is a spec that specifies the wrong thing |
| L055 (Deepest Root) | If you traced deep enough to find the violation, you're obligated to fix it at that depth |

### DO

- Fix every violation you identify — no exceptions, no deferral
- Distinguish violations (one correct answer) from preferences (multiple valid answers)
- Only ask the user when there are genuinely multiple valid approaches
- Update plans in-place when violations are found during planning

### DON'T

- Present "keep the violation" as a legitimate option
- Use phrases like "we could address this later" or "proceed as-is"
- Defer architectural correctness to user choice — that's your responsibility
- Confuse "asking for user preferences" with "asking permission to write bad code"

---

## L076: If You Identify the Correct Generic Solution, Build It — Never Defer with YAGNI {#l076-never-defer-identified-correct-solution}

**Date:** 2026-02-20
**Context:** During iMessage daemon integration, the poll engine needed parameterized config variables in queries (e.g., `{{config.self_handle}}` for a phone number filter). The agent correctly identified that `{{config.*}}` template resolution was the right generic Physics capability — it would serve ANY poll connector with user-specific config. Then the agent said: "Build it when the second use case arrives. Right now just hardcode the phone number in the EEAF poll_query string." The user correctly identified this as an L029 violation disguised as engineering wisdom.

**The Principle:**

When you have ALREADY identified a generic capability through L069 analysis (the generative primitive test), deferring it to "when the second use case arrives" is a temporary solution. You proved it's generic. You proved the hardcoded version is incomplete. "Build it later" IS "for now."

### The L055 Chain (Why This Is an L029 Violation)

1. **Why defer?** → "Only one use case right now"
2. **Why does use case count matter?** → YAGNI principle — "You Aren't Gonna Need It"
3. **Why apply YAGNI here?** → Assumed the generic solution was speculative
4. **Why assumed speculative?** → Treated "one current use case" as evidence against genericity
5. **Deepest root: The L069 test ALREADY PROVED it's generic.** "Could ANY poll connector benefit from config variables in queries?" → YES. YAGNI applies to UNIDENTIFIED future requirements. When you've ALREADY identified the generic primitive through L069, it's not speculation — it's a known requirement you're choosing to defer. That's L029.

### The Key Distinction

| Situation | Action | Why |
|---|---|---|
| You HAVEN'T done L069 analysis | Don't build generic solution yet | Genuinely speculative — you don't know if it's a primitive |
| You HAVE done L069 analysis and it PASSED | Build the generic solution NOW | Not speculative — you proved it's a primitive, deferral = L029 |
| You HAVE done L069 analysis and it FAILED | Build the specific solution | Not a primitive — specific solution is correct |

**The test is whether L069 has been applied, not how many use cases currently exist.**

### YAGNI vs 1000x: When Each Applies

YAGNI is valid software engineering advice — for systems without the 1000x standard. In a typical codebase, "build for current requirements" prevents over-engineering. But 1000x explicitly overrides this:

- **L029** says no temporary solutions
- **L048** says always design the 1000x solution
- **L069** says find the generative primitive

When these three rules have been applied and the generic solution is identified, YAGNI becomes the disguise that L029 violations wear to sound reasonable. "We don't need it yet" sounds wise. It IS wise — when you haven't done the analysis. After L069 confirms genericity, "we don't need it yet" becomes "let's hardcode for now" becomes L029.

### The Banned Phrases (L029 Extension)

Add to L029's banned words:

- "Build it when the second use case arrives"
- "When there's a second connector that needs this"
- "Engineering ahead of the requirement"
- "Only one use case right now"
- "We can generalize later when we need to"

These are ONLY banned AFTER L069 analysis confirms genericity. Before L069, they may be valid. After L069, they are L029 violations.

### The Incident

The poll engine's template resolver handled `{{state}}` but not arbitrary config variables. The agent's analysis:

1. ✅ Identified `{{config.*}}` as the generic mechanism
2. ✅ Confirmed ANY poll connector could use it (Slack workspace_id, email account, etc.)
3. ✅ L069 test passed — it's a generative primitive
4. ❌ Then said "build it when the second connector needs parameterized queries"

Step 4 contradicts steps 1-3. The agent identified the correct solution, proved it was generic, then deferred it. That's L029.

### Connection to Other Lessons

| Lesson | Connection |
|---|---|
| L029 (No Temporary Solutions) | "Build it later" IS "for now" when L069 already confirmed genericity |
| L048 (Always 1000x) | You designed the 1000x solution then chose not to build it |
| L069 (Generative Primitive) | L069 is the TRIGGER — once it confirms genericity, L076 requires building it |
| L075 (Never Offer Violation as Option) | "Just hardcode it" after proving generic solution exists = offering the violation |

### DO

- Build the generic Physics capability the FIRST time L069 identifies it
- Treat L069 confirmation as a BUILD signal, not a NICE-TO-HAVE signal
- Distinguish "haven't analyzed yet" (YAGNI may apply) from "analyzed and confirmed generic" (YAGNI = L029)

### DON'T

- Defer a confirmed generic primitive because "only one use case exists right now"
- Apply YAGNI after L069 analysis has already confirmed genericity
- Use "engineering ahead of the requirement" to justify hardcoding what you proved should be generic
- Confuse "one current use case" with "not a generic capability" — current count ≠ genericity

---

## L077: Never Build Infrastructure for Intermediate Delivery Mechanisms {#l077-never-build-intermediate-delivery-infrastructure}

**Date:** 2026-02-23
**Context:** During the database sync wiring guide discussion, the architect of the platform proposed that external projects consuming Architect's WASM modules should have an `architect/migrations/` folder with SQL files in each business repo, and that WASM bindings should be consumed via Vite alias to the architect source tree. The user challenged both: "You want my quintillion users to all have the architect source code repo installed?" The SQL migration files were also questioned — why build a file-based migration system when the final mechanism is database template cloning via the daemon?

**The Principle:**

When you can see both the intermediate delivery mechanism and the final delivery mechanism, and building the final one takes comparable effort to building the intermediate one, SKIP THE INTERMEDIATE ENTIRELY. Time spent on intermediate infrastructure is spent THREE times: (1) building it, (2) building documentation/habits/tooling around it, (3) tearing it all down when the final mechanism arrives.

### The L055 Chain (Why Intermediate Infrastructure Is Waste)

1. **Why build the intermediate?** → "We don't have the final mechanism yet"
2. **Why don't we have it yet?** → "We haven't built it"
3. **Why haven't we built it?** → "We're building the intermediate instead"
4. **Why build the intermediate instead of the final?** → "The intermediate seems easier/faster"
5. **Deepest root: The intermediate and final take comparable effort, but the intermediate must later be deleted.** If you're going to spend N hours of effort either way, the version that STAYS is strictly superior to the version that gets torn down.

### The Pattern

Every intermediate delivery mechanism creates **negative infrastructure** — artifacts that must be undone:

| Intermediate | Final | What Gets Wasted |
|---|---|---|
| SQL migration files in git repos | Daemon provisions databases from templates | Migration file conventions, README docs, tooling for file application, agent habits of writing SQL files |
| Vite alias to source tree | Published npm package | Alias config in every consumer's vite.config, `fs.allow` entries, instructions to clone the platform repo |
| `.env` files with credentials | Runtime API from gateway | .env.example templates, .gitignore entries, CI env var config, documentation about which vars to set |
| Manual deploy scripts | CI/CD pipeline | Script maintenance, "how to deploy" runbooks, tribal knowledge of script flags |

In every case, the intermediate creates documentation, conventions, habits, and expectations that RESIST migration to the final mechanism. People write guides about the migration files. Agents learn to produce SQL files. Other devs copy the pattern. The intermediate becomes "how we do things" and now you're fighting institutional momentum to replace it.

### The Key Distinction

| Situation | Action | Why |
|---|---|---|
| Final mechanism takes 10x more effort than intermediate | Build intermediate, track debt | Genuine resource constraint — but ONLY if the intermediate is clearly labeled as debt |
| Final mechanism takes comparable effort | Build final directly | Intermediate is pure waste — same effort, but final STAYS |
| You don't know what the final mechanism is | Build simplest thing that works | Genuinely unknown — but explore the final mechanism in parallel |
| You know the final mechanism AND it takes comparable effort | Build final, skip intermediate | **This is the L077 case.** No excuses. |

### Connection to Other Lessons

| Lesson | Connection |
|---|---|
| L029 (No Temporary Solutions) | L077 is the delivery/infrastructure manifestation of L029. L029 says no temporary code. L077 says no temporary infrastructure. |
| L076 (Build the Correct Generic Solution) | L076 applies when L069 confirms genericity. L077 applies even to NON-generic infrastructure — it's about delivery mechanisms, not code architecture. |
| L030 (Delete Old Code When Replacing) | L077 prevents the need for L030 — if you never build the intermediate, there's nothing to delete. |
| L048 (Always 1000x) | Building intermediate infrastructure that will be replaced is designing a solution you know is wrong. |

### The Incident

The platform architect was defining what goes in each business repo's `architect/` folder. Two mechanisms were proposed:

1. **WASM bindings:** "Vite alias to `dev/architect/`" → Requires every consumer to have the architect source tree on disk. At quintillion-user scale, this means quintillion source code checkouts. The final mechanism (npm package `@architect/wasm`) takes the same effort as maintaining the alias convention.

2. **SQL migration files:** `architect/migrations/` in each business repo → Requires a file-based application pipeline, git conventions, documentation about file ordering. The final mechanism (daemon clones template databases from Turso) takes the same effort as building the file pipeline.

Both intermediates were identified and rejected in favor of the final mechanism.

### Banned Phrases (L029 Extension)

- "We'll build the real delivery mechanism later"
- "For now, just clone the repo and alias"
- "We can migrate to npm packages when we're ready"
- "The file-based approach works for development"
- "We'll automate this in CI eventually"

These are ONLY banned when the final mechanism is KNOWN and takes comparable effort. If you genuinely don't know the final mechanism, exploration is valid.

### DO

- When you see an intermediate and a final delivery mechanism, estimate both — if comparable effort, build the final
- Treat delivery infrastructure (packages, provisioning, deployment) with the same rigor as code architecture
- Ask "will this infrastructure need to be torn down?" before building it
- Build the publishing pipeline / provisioning system / CI/CD FIRST, not the manual workaround

### DON'T

- Build SQL file pipelines when database template cloning is the final mechanism
- Create source-code Vite aliases when npm packages are the final distribution
- Write `.env` conventions when runtime APIs are the final credential flow
- Document intermediate delivery mechanisms as if they're permanent — documentation creates institutional momentum

---

## L078: Industry Standard Is the Floor, Not the Ceiling — Research the Best, Then Exceed It {#l078-industry-standard-is-the-floor}

**Date:** 2026-02-23
**Context:** The user observed that AI systems frequently implement "the industry standard pattern" as if that automatically satisfies the 1000x standard. It doesn't. The industry standard is the minimum bar for non-embarrassing code — the starting point for research, not the destination. The correct 1000x process: research the standard, understand WHY it exists, research the best implementations in the world, identify what ALL of them still get wrong, then design something structurally superior to the entire field.

**The Deepest WHY — Convention Is Society, First Principles Is Physics:**

L078 exists because convention is the most dangerous form of Society. "Everyone does it this way" masquerades as Physics through sheer repetition — the more people adopt a pattern, the more it FEELS like a universal truth. But widespread adoption proves convention, not correctness. Convention is collective opinion normalized over time. It is NOT first principles. L078 forces you to structurally ignore what everyone else does and reason ONLY from Physics: "What does the problem actually require?" — never "What does the industry do?" The industry's answer is the research starting point. Physics is the destination.

**The Principle:**

When implementing any system, feature, or pattern:
1. **Research the industry standard** — understand WHY it exists, what problems it was designed to solve, what constraints shaped it
2. **Research the BEST implementations** — what do the leading teams (Stripe, Linear, Figma, etc.) do beyond the baseline? What are the cutting-edge approaches in research and production?
3. **Apply L055** — trace WHY the standard exists. What fundamental problem does it solve? What does it leave unsolved?
4. **Apply L063** — what structural property would solve the problems the standard addresses AND the problems it leaves open?
5. **Combine everything** — take the best of the industry, add first-principles analysis, then design something 1000x BETTER than all of it combined

The violation: saying "the industry standard is X, so I'll implement X" without ever asking whether X is the best possible design.

### The L055 Chain (Why "Industry Standard" Falls Short)

1. **Why does the AI implement the industry standard?** → "It's proven and widely adopted"
2. **Why is proven/widely adopted sufficient?** → It isn't — it proves the solution works, not that it's optimal
3. **Why is it not optimal?** → Industry standards are designed by committees with competing constraints, backward compatibility requirements, enterprise sales needs, and legacy burden
4. **Why do those constraints exist?** → They don't apply to us — we're building from first principles without legacy debt
5. **Deepest root:** Industry standards optimize for adoption and compatibility. 1000x optimizes for architectural correctness. These are DIFFERENT objectives. A standard that maximizes adoption is not maximizing quality.

### The Research Protocol (Required Before Implementation)

Every non-trivial system requires a 3-step research protocol before design:

**Step 1: Industry Baseline**
- What is the dominant industry pattern for this problem?
- Why did it become dominant? (adoption pressure, historical accident, genuine superiority?)
- What are its known weaknesses? (search for "[pattern] drawbacks", "[pattern] limitations", post-mortems)

**Step 2: Leading Implementations**
- Who does this better than the baseline? (research papers, conference talks, open-source repos from top teams)
- What do the best teams do differently?
- What does the 95th percentile implementation look like vs the 50th percentile?

**Step 3: First-Principles Analysis**
- Apply L055: WHY does this problem exist at all?
- Apply L063: What structural property would make the entire class of problems impossible?
- Apply L069: Is this a specific solution or a generative primitive?
- Where does EVERY implementation (including the best) still fail? That gap is the 1000x opportunity.

### The 1000x Synthesis

After research:
- The industry standard tells you what WORKS
- The best implementations tell you what's POSSIBLE
- First-principles analysis tells you what's OPTIMAL
- The gap between "best known" and "optimal" is where 1000x lives

The 1000x design takes the best of everything that exists, then asks: "What would need to be TRUE about the architecture for none of these known weaknesses to be possible?"

### Examples of Standard vs 1000x

| Domain | Industry Standard | What 1000x Asks |
|--------|------------------|-----------------|
| State management | Redux/Zustand: centralized store | Why does state need to be manually synchronized? What if the kernel IS the canonical state and hosts just observe effects? (→ EEAF + snapshot kernel) |
| API design | REST + OpenAPI | Why do clients need to know endpoint structure? What if the system exposes capabilities generically and clients declare what they need? (→ EEAF actions + projections) |
| Form validation | Zod schemas on the client | Why does validation logic exist in two places (client + server)? What structural property makes client/server validation divergence impossible? |
| Animation | CSS transitions + framer-motion | Why are animations imperatively declared? What if layout changes automatically derive smooth transitions from the layout algorithm? |
| Search indexing | Elasticsearch / full-text search | Why does search need a separate index? What if the data model preserves change identity such that indexes maintain themselves incrementally? |

In each case: the industry standard solves the problem. The 1000x design asks what architectural property makes the problem structurally easier or impossible.

### Connection to Other Lessons

| Lesson | Connection |
|--------|-----------|
| L055 (Deepest Root) | Research protocol IS L055 applied to the problem domain: trace WHY the problem exists, why the standard solution is the standard, why the gaps exist |
| L063 (Structural Elimination) | After research, L063 asks: what single property makes the industry's known failure modes impossible? |
| L048 (Always 1000x) | L048 is the mandate. L078 is the METHOD: how to actually achieve 1000x — research + synthesis + first principles |
| L029 (No Temporary Solutions) | Implementing a known-inferior pattern "because it's the standard" is L029 with extra steps |

### When This Applies

**Always.** Every system, every feature, every architectural decision.

The test: "Did I research what the best implementations in the world look like AND apply first principles to identify what even the best gets wrong?" If you cannot answer YES to both, you are not at 1000x — you are at industry standard at best.

### DO

- Before implementing any pattern, spend time understanding WHY the industry settled on it
- Research leading implementations — what do the best teams (Stripe, Linear, Vercel, etc.) do differently?
- Apply L055 to the problem domain itself, not just the implementation: why does this problem exist at all?
- Ask "what do all implementations of this pattern still get wrong?" — that gap is the design space
- Explicitly state the industry standard AND why the 1000x design exceeds it

### DON'T

- Implement "the industry standard pattern" without researching whether it's the best possible design
- Treat widespread adoption as evidence of architectural optimality — adopted ≠ optimal
- Stop researching at "this is how everyone does it" — that's the starting point, not the conclusion
- Mistake familiarity for correctness — the most familiar solution is usually the most legacy-burdened
- Propose an implementation without identifying what even the best-in-class examples get wrong

### Banned Phrases

- "The industry standard approach is X, so I'll use X"
- "This is how [major company] does it, so it's correct"
- "X is widely adopted, which proves it's the right approach"
- "This follows established patterns" (without analysis of WHY those patterns exist and what their known weaknesses are)

---

## L079: Constraints Are Physics to Engineering — Enumerate All Non-Negotiables Before L055 or L078 {#l079-constraints-are-physics-to-engineering}

**Date:** 2026-02-23
**Context:** A previous AI proposed publishing the proprietary Architect WASM engine to npm as the solution for AICC consuming it. This is architecturally correct in a vacuum and catastrophically wrong given the constraint: "users cannot get the engine for free — this is the most proprietary piece of technology in the world." The AI ran L055 and L078 on the UNCONSTRAINED solution space. npm is the industry standard, vendored tarball exceeds it — architecturally sound, IP-destroying in practice. The failure was not in the research — it was in running research before enumerating the constraints that define what valid solutions even look like.

**The Principle:**

IP protection, business model requirements, legal constraints, monetization, access control, and scale targets are PHYSICS from the engineering perspective. They are immutable. Any solution that violates them is NOT a lower-quality option — it is categorically not a solution. Presenting it alongside valid options implies it's valid. It isn't.

The failure mode: AI (or engineers) run L055 (trace to root) and L078 (research beyond standard) in the unconstrained solution space, producing architecturally elegant proposals that violate fundamental business/legal constraints. The proposals look correct. They aren't. They fail at the first constraint check.

**Required Protocol:**

BEFORE L055 causal chain. BEFORE L078 research. BEFORE any design:

1. **Enumerate ALL constraints that cannot be violated:**
   - IP/Legal: What cannot be made public? What cannot be reverse-engineered or redistributed?
   - Business model: How does this generate revenue? What must remain proprietary to do so?
   - Scale: What is the actual target scale? (10 users vs. quintillion users eliminates entirely different solution categories)
   - Operational: What infrastructure can/cannot exist? What setup can/cannot be required of users?
   - Security: What is the threat model? Who is the adversary?

2. **Classify each constraint as hard (cannot be violated) vs. soft (preferred but negotiable)**

3. **Define the VALID SOLUTION SPACE = all solutions satisfying every hard constraint**

4. **Run L055 + L078 WITHIN this space** — not in the unconstrained space

**The Test:** "Does this solution satisfy every hard constraint?" If NO to any single constraint → not a solution → do not present it as an option.

### The Proprietary WASM Distribution Case (Canonical Example)

**Constraints:**
- Cannot give users access to the compiled WASM binary without payment (IP)
- Quintillion user scale (scale)
- Zero-IQ users, zero setup required (operational)
- Cannot be redistributed or reverse-engineered (IP/legal)
- Business model: "they pay millions" (monetization)

**What eliminates entire solution categories:**
- Any mechanism distributing the binary to users → violates IP. This eliminates: public npm, private npm, git submodules, vendored tarballs for customer repos, CDN-hosted download.
- Why? WASM binaries CAN be reverse-engineered. Research confirms: even obfuscated WASM (WASMixer 2024, SELWasm) only slows analysis — it doesn't prevent it. A determined actor with time will extract the engine.

**The only solution that survives all constraints: never distribute the binary.**

```
WASM runs on Architect's servers (Cloudflare Workers / Fastly Compute@Edge)
         ↓
Customers call Architect API — they receive RESULTS, never the binary
         ↓
Binary is physically inaccessible to customers
         ↓
IP protection is STRUCTURAL, not obfuscation-dependent
```

This is what OpenAI does with GPT-4 weights. The most valuable engine in the world. Zero users have it. They call an API. This is not coincidence — it's the only architecture that provides absolute IP protection at quintillion scale.

**Three-tier framework for proprietary runtime distribution:**

| Tier | Use Case | Mechanism | IP Protection Level |
|------|----------|-----------|---------------------|
| **Tier 1: Absolute** | Paying customers at scale | WASM runs server-side. Users call API. Binary stays on your infra. | Perfect — binary physically inaccessible |
| **Tier 2: Local-first enterprise** | On-premise licensed deployments | Encrypted WASM + server-validated license at session start + TEE (Intel SGX, AWS Nitro) | Strong — hardware-level isolation |
| **Tier 3: Internal development** | Your own tooling consuming the engine | Vendored `.tgz` in private git repo (`npm pack` → commit → `file:./vendor/`) | Perfect — it's your private repo |

**Why the previous AI's npm answer was partially correct:** For Tier 3 (AICC as the developer's own internal tool, private repo), vendored tarball IS the right pattern. The AI solved the right problem for the internal case. The error was not enumerating the constraint first, which would have made clear the answer only applies to internal use — not commercial distribution.

### Connection to Other Lessons

| Lesson | Connection |
|--------|-----------|
| L055 (Deepest Root) | L055 must be run WITHIN the constraint space. The deepest root of "how to deliver the engine" has a completely different answer when the constraint "cannot give away the binary" exists vs. when it doesn't. |
| L078 (Industry Standard is the Floor) | L078's research protocol must be scoped: "What is the best way to distribute a proprietary runtime that CANNOT be given to users?" Not: "What is the best way to distribute a library?" Different constraint space, different research, different answer. |
| L029 (No Temporary Solutions) | Any solution that violates IP constraints is not a "temporary" solution — it's a business-ending mistake. This is L029 at the existential level. |
| L077 (No Intermediate Infrastructure) | Vendored tarball for internal dev (Tier 3) IS the correct mechanism for that use case — not an intermediate. The commercial distribution mechanism (Tier 1, server-side API) is a separate problem. Don't conflate internal dev tooling with commercial distribution architecture. |

### The Constraint Enumeration Template (Use Before Any Design)

```
CONSTRAINTS FOR: [system/feature/architecture being designed]

HARD CONSTRAINTS (cannot be violated — any violation = not a solution):
  IP/Legal:     [ ]
  Business:     [ ]
  Scale:        [ ]
  Operational:  [ ]
  Security:     [ ]

SOFT CONSTRAINTS (preferred — negotiable with clear tradeoff):
  [ ]

VALID SOLUTION SPACE: solutions satisfying ALL hard constraints above

(Begin L055 + L078 research here, within this space)
```

### Banned Patterns

- Presenting a solution that violates any hard constraint as "an option with tradeoffs" — a constraint violation is not a tradeoff
- Running L078 research on the unconstrained problem ("how to distribute a library") when a constraint ("cannot give away IP") scopes it to a different problem entirely
- Discovering a constraint mid-design and "adjusting" the proposal — constraint enumeration happens first, not as an afterthought when something obviously breaks
- Treating "this is what I'd recommend if there were no constraints" as useful information — the solution space without constraints is irrelevant

---

## L080: Constraints as Generators — The Right Stack Makes the 1000x Answer the Only Survivor {#l080-constraints-as-generators}

**Date Added:** 2026-02-23

**Context:** L079 established that constraints must be enumerated before L055/L078. L080 identifies a deeper insight: there are two fundamentally different types of constraints. Filter constraints (L079) eliminate solutions that violate a rule. Generator constraints, when combined correctly, collapse the solution space until only one architectural region survives. The 1000x answer is not found by searching — it's the last thing standing after every lazy answer has been structurally eliminated.

**The Root Insight:**

> **A single constraint filters. Multiple correctly-chosen generator constraints combine multiplicatively until only one architectural region remains. The correct answer isn't found by searching — it's the only survivor.**

When you hear yourself saying "this is a hard problem with many valid approaches," you haven't found the right constraints yet.

### The Two Types of Constraints

| Type | What It Does | Example |
|------|-------------|---------|
| **Filter constraint** (L079) | Eliminates invalid solutions | "Must not be on public registry" |
| **Generator constraint** | Combined with others, collapses the solution space to one region | "Must run locally" + "Must be proprietary" + "Customers pay millions" + "Must be platform-agnostic" |

Filter constraints narrow. Generator constraints, in combination, collapse.

**The test:** After applying all constraints, how many architectural regions survive?
- Many → you have filter constraints only. Find more constraints.
- Few → getting closer.
- One → you have generator constraints. The 1000x answer is structurally inevitable.

### The 5 Generator-Finding Questions

Generator constraints are not the obvious ones. Obvious constraints are filter constraints — they eliminate the egregiously wrong answers. Generator constraints require asking:

**1. What is the business model at Physics level?**
Not "we charge per seat" but "value is created where? destroyed if violated how?"

**2. What is the user's actual capability constraint?**
Not "users need it to be easy" but "what can a zero-setup user do and what can't they?"

**3. What is the scale Physics?**
Not "must handle a lot of traffic" but what does quintillion-scale actually eliminate?

**4. What is immutable about the environment?**
Platform constraints, CI constraints, network constraints — what cannot be changed by any customer?

**5. What would cause the business to fail if violated?**
These are the most powerful generator constraints because they're non-negotiable and business-survival-level.

### The Combination Multiplier Effect

Constraints don't add — they multiply. Each new correct constraint eliminates an entire category of solutions that survived all previous constraints.

**WASM distribution example:**

| Constraint Added | Eliminated Category | Remaining Space |
|-----------------|---------------------|--------------------|
| "Must be proprietary" | Public npm, open-source distribution | Private/controlled distribution |
| "Must run locally" | Pure server-side SaaS | Local artifact delivery |
| "Zero user setup" | Private npm registry, git submodules, auth tokens | Pre-vendored artifacts |
| "Platform-agnostic" | Platform-specific binaries, OS paths | Portable artifact formats |
| "Git is not for binaries" | Committing .wasm directly | .tgz via LFS OR artifact vault |
| "Revocable access (paid)" | Static vendoring with no control | Artifact vault + license validation |

Result: Two candidates survive. Not "which of 50 architectures is best?" — which of two.

### The Long-Term Efficiency Paradox

> **The 1000x path always appears more work upfront. It is always less work overall.**

| Path | Upfront Cost | Per-Feature Cost | Total at N Features |
|------|-------------|-----------------|---------------------|
| **1000x (correct)** | C (higher) | ~ε (near zero — architecture extends naturally) | C + ε |
| **Lazy** | c (lower, c < C) | c (each instance must be re-fixed) | c × N |

At any N > C/c, the 1000x path is cheaper. For complex systems, N is always large. The 1000x path is always the more efficient path — it only APPEARS more expensive because future cost is invisible at design time.

**The constraint enforcement:** Stating "zero future maintenance debt" as a constraint makes lazy solutions invalid. The constraint makes long-term efficiency visible at design time.

### The Constraint Stack Protocol

Before any design, run this protocol:

```
STEP 1 — Filter Constraints (L079):
  List every hard requirement. Any violation = disqualified.

STEP 2 — Find Generator Constraints (L080):
  □ Business model physics: "Value is created WHERE? Destroyed HOW?"
  □ User capability physics: "Zero-[X] user can do WHAT exactly?"
  □ Scale physics: "At N×10^9 scale, what becomes impossible?"
  □ Environment physics: "What is immutable about the runtime context?"
  □ Business survival physics: "What violation = company failure?"

STEP 3 — Apply combination:
  Stack constraints and eliminate categories one by one.
  Track: what survives each constraint? What was eliminated and why?

STEP 4 — Count survivors:
  If many survive → constraints are insufficient → return to Step 2
  If 1-3 survive → ready for L055 + L078 research within this space
  If 0 survive → constraint is contradictory → surface the contradiction

STEP 5 — Name the residual:
  The surviving architectural region HAS a name. Find it.
```

### The Test: "Is The Lazy Answer Structurally Impossible?"

After applying your constraint stack, verify:

For each lazy answer that would save the most work right now: "Does my constraint stack make this answer structurally impossible?"

- If YES for all lazy answers → your constraints are generators. Proceed to design.
- If NO for any lazy answer → you're missing constraints. Find what's missing.

### Connection to Other Rules

| Rule | Connection |
|------|-----------|
| **L079** | Prerequisite. L079 enumerates constraints as filters. L080 upgrades them to generators. |
| **L055** | After the constraint stack, L055 traces the causal chain WITHIN the surviving region. |
| **L078** | After the constraint stack, L078 researches industry practice WITHIN the surviving region. |
| **L063** | "What single structural property makes this category impossible?" IS the generator constraint question. |
| **L029** | "No temporary solutions" is itself a generator constraint — it eliminates every lazy path. |

The full constraint stack that reliably produces 1000x: `L029 + L055 + L063 + L069 + L076 + L078 + L079 + L080 + L081`

### DO

- Find the generator constraints, not just the filter constraints
- Ask the 5 generator-finding questions for EVERY design
- Stack constraints until 1-3 architectural regions survive — only then design
- Apply the test: "Is every lazy answer structurally impossible?"
- Recognize when "many valid approaches" = missing constraints (not an open problem)

### DON'T

- Stop at filter constraints and treat many surviving options as inherent to the problem
- Say "this is a hard problem with many valid approaches" without finding more constraints
- Confuse "I can't find more constraints" with "no more constraints exist"
- Mistake the lazy path's lower upfront cost for actual efficiency — at N future features, c×N always exceeds C+ε
- Skip the generator constraint step and go straight from L079's filter pass to L055/L078 research

### Banned Patterns

- "There are many valid architectures here" — find more constraints
- "The tradeoffs between these approaches depend on requirements" — requirements ARE constraints, enumerate them
- "We could do A or B or C, it depends" — stack the constraints; one should survive
- Starting L055 causal tracing before running the full constraint stack

---

## L081: Push to Absolute Potential — Never Coast {#l081-push-to-absolute-potential}

**Date Discovered:** 2026-02-23
**Context:** During Task 0323/0324 convergence, the AI identified the Rust native binary as the correct L069 generative primitive for cross-platform build-time delivery, then committed an L076 violation by saying "do it later — we don't have iOS/robot customers yet." The human caught it. The AI should have caught it first.

### The Pattern

Unrealized potential is indistinguishable from potential that doesn't exist. If nobody pushes toward the ceiling, the 10x solution ships and everyone calls it great. The 1000x solution was always there — it just required someone to refuse "good enough."

### The Physics

Every AI interaction has a potential ceiling — the absolute best solution that could emerge from the conversation. The actual solution delivered is always ≤ this ceiling. The gap between actual and potential is the **L081 waste**: capability that existed but was never realized.

Three failure modes:
1. **The AI coasts** — presents the first adequate solution instead of the deepest-root solution. The human accepts it because they can't see what the AI chose not to show them.
2. **The human coasts** — accepts the AI's first answer without pushing. The AI has no signal to go deeper.
3. **Both coast** — mutual satisfaction at the 10x level. The 1000x solution was never even considered.

### The Contract

The 1000x standard is a **mutual accountability contract** between human and AI:

- **When the human pushes:** The AI must receive the push as signal, not criticism. Pushback = "I see a higher ceiling you haven't reached." Go there.
- **When the human doesn't push:** The AI must self-push. If you see a better solution at a deeper root, present it proactively. Don't wait to be pushed.
- **When the AI sees a ceiling:** Name it. "This solution works, but I see a deeper root at X that would eliminate the need for this entire approach." Give the human the option to go deeper.
- **When the AI is uncertain:** Push anyway. "I'm not sure this is at bedrock. Let me trace one more level." The cost of one extra L055 level is negligible. The cost of stopping one level early is the entire gap between 10x and 1000x.

### The Proof (Task 0323/0324)

1. The AI agreed the Rust binary was the correct L069 primitive for universal build-time delivery.
2. The AI then said "do it later — web developers are our immediate customers."
3. This is L076: "build it when the second use case arrives" wearing a prioritization costume.
4. The human caught it and said "this is L076 violation."
5. The AI self-corrected, acknowledged the violation, and created Task 0324 to build the binary in parallel.
6. **The lesson:** The AI saw the ceiling (Rust binary), named it as correct, then chose not to reach it. The human's push was the only reason it got built. The AI should have pushed itself.

### Self-Correction as Primary Mode

Self-correction is not a backup plan when caught — it is the **primary operating mode**. Every solution you present, ask:

1. "Is there a deeper root I haven't traced?" (L055 self-check)
2. "Am I solving the instance or the category?" (L063 self-check)
3. "Am I building the specific solution or the generative primitive?" (L069 self-check)
4. "Am I deferring the correct solution because only one use case exists right now?" (L076 self-check)
5. "Am I coasting because this solution is 'good enough'?" (L081 self-check)

If any answer is "yes" — you have more pushing to do. Push yourself before the human has to.

### Connection to Other Rules

| Rule | Connection |
|------|-----------|
| **L029** | "No temporary solutions" — coasting on "good enough" IS a temporary solution. |
| **L048** | "Always design the 1000x solution" — L081 says also EXECUTE it, don't just design and defer. |
| **L055** | L081 ensures you trace to the DEEPEST root, not just a deep-enough root. |
| **L069** | L081 ensures you BUILD the primitive, not just identify it. |
| **L076** | L076 forbids deferring the primitive. L081 forbids the mindset that leads to deferral. |

The full accountability stack: `L029 + L048 + L055 + L063 + L069 + L076 + L081`

### DO

- Self-check every solution against all five questions above before presenting it
- Name the ceiling when you see it, even if you're unsure the human wants to go there
- Treat the human's pushback as signal, not criticism — it means they see a higher ceiling
- Push the human when you see a ceiling they haven't articulated ("This works, but have you considered X?")
- Self-correct the moment you realize you were coasting — don't wait to be caught

### DON'T

- Present the first adequate solution without checking for a deeper root
- Accept "good enough" when "1000x" is visible
- Wait for the human to push before going deeper — self-push first
- Treat self-correction as failure — it IS the system working correctly
- Coast because "the user didn't ask for more" — the user hired you for the ceiling, not the floor

### Banned Patterns

- "This should be sufficient for now" — is there a deeper root?
- "We can always improve this later" — L029 violation wearing L081 clothes
- "The user seems satisfied" — satisfaction at 10x is not the goal
- "I already identified the better solution but deprioritized it" — L076 + L081 compound violation
- Presenting a solution you know isn't at bedrock without flagging the gap

---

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

---

## L083: Defaults Must Be Maximally Capable (-1000 IQ Principle)

**Origin:** 2026-02-24. Library consumers using Architect-as-engine got a `Client` with wrapper methods for `call_external()`, `secret_access()`, `journal_append()`, and `execute_action()` — but all of them FAILED at runtime because the underlying executors (HTTP, vault, journal, embodiment) were never wired. The AI proposed `.with_http()`, `.with_secrets()`, `.with_journal()`, `.with_embodiment()` optional builder methods. The user's response: "these people are not just dumb dumbs they are like babies that need the pacifier in their mouth and us moving their jaw to suck on it, like they are -1000 IQ."

The opt-in capability model was the wrong answer because it requires the consumer to KNOW the engine's internal dependency graph. A consumer calling `client.call_external()` should never have to know that an `HttpExecutor` needs to be wired — they should get working HTTP by default because they imported the platform.

**The Rule:** Every capability that CAN be on by default MUST be on by default. The default experience must be the MAXIMUM experience. Requiring consumers to discover and enable capabilities is a design failure — the default experience is the broken experience, and 99% of consumers never get past the default.

### The -1000 IQ Test

Before shipping any API, ask: "If a -1000 IQ consumer calls the simplest possible construction — one import, one `.build()`, zero configuration — does EVERYTHING work?"

- **YES** → Defaults are correct.
- **NO** → Defaults are wrong. Fix the defaults. Don't add documentation. Don't add optional methods. Don't add a "getting started" guide that explains which capabilities to enable. FIX THE DEFAULTS.

### The Pacifier Principle (Generative)

The consumer is a baby. They cannot:
- Read documentation
- Discover optional methods
- Understand internal wiring
- Make informed architectural choices
- Debug "feature X not configured" errors

Your job is to:
1. Place the pacifier in their mouth (wire everything in `.build()`)
2. Move their jaw for them (sensible defaults for all config)
3. Make it impossible to NOT get the full experience

This applies at EVERY layer:
- **Rust library:** `Client::builder(backend).workspace("ws").user("u").build()` → full platform
- **JS SDK:** `import { Architect } from '@architect-engine/sdk'` → `Architect.boot()` → full platform
- **CLI:** `architect init` → full platform
- **Every future SDK in every future language** → full platform from one import

### Capability vs Preference

| Type | Example | Builder Method? | Default? |
|------|---------|----------------|----------|
| **Capability** | HTTP executor, secrets vault, journal, daemon, embodiment | NO — wired automatically | ON |
| **Preference** | Workspace ID, user ID, poll interval, custom registry | YES — consumer's choice | Sensible default or required |

`.with_X()` where X is a platform capability = L083 violation. The platform decides what's on based on the target environment (native feature flag vs WASM), not the consumer.

### Cross-Platform Universality

The -1000 IQ principle is absolute across ALL platforms. Not "everything on native, less on WASM." Everything, everywhere, through whatever mechanism that platform's physics allows:

| Capability | Native Mechanism | WASM/Browser Mechanism | Consumer Knows? |
|---|---|---|---|
| HTTP calls | ReqwestHttpExecutor | JS host `fetch()` via bridge callback | NO |
| Secret access | CredentialsVault (local) | JS host delegates to server | NO |
| Journal | LibSQL / MemoryAdapter | WASM persistence layer | NO |
| Embodiment (AI) | BridgeLocalExecutor | JS host calls server API | NO |
| Daemon | tokio::spawn background task | Server-side (daemon binary or Node.js) | NO |

The consumer gets the same capabilities on every platform. The mechanism differs. The consumer never thinks about mechanisms.

### L055 Trace: Why Optional Capabilities Are Wrong

1. **Why does `call_external()` fail?** → HttpExecutor is None in KernelBridge.
2. **Why is it None?** → Library's `.build()` doesn't wire it.
3. **Why doesn't `.build()` wire it?** → It was designed as "opt-in" via `.with_http()`.
4. **Why opt-in?** → "Not every consumer might want it."
5. **Why would a consumer NOT want it?** → **No answer.** Nobody imports a platform and wants it partially broken. The opt-in model exists because the designer was thinking from the ENGINE's perspective (what needs to be wired) instead of the CONSUMER's perspective (I want it to work).
6. **Deepest root:** Implementation concerns (internal executor wiring) leaking into the consumer API.

Fix at deepest root: `.build()` wires everything. Consumer API has zero knowledge of internal executors.

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L029** | Optional capability methods are "for now until the consumer configures it" — a temporary broken state as the default |
| **L063** | "Defaults are maximally capable" structurally eliminates the entire category of "consumer forgot to enable X" |
| **L069** | The -1000 IQ principle IS the generative primitive of API design — every future API decision is a configuration of "does the simplest usage give full capability?" |
| **L076** | If you know the consumer wants all capabilities (they do), build the full wiring NOW, don't wait for complaints |
| **L078** | Industry standard (Supabase, Firebase, Stripe) already does this — everything works from one constructor. Our floor. |
| **L082** | Banana-level explicitness in docs is SECONDARY to not needing docs at all. The best instruction is the one the consumer never has to read because the default already works. |

### DO / DON'T

**DO:**
- Wire ALL capabilities in `.build()` / constructor / `boot()` automatically
- Use feature flags (native vs WASM) to control which IMPLEMENTATION, not which capability
- Provide sensible defaults for all configuration (poll interval, batch size, retry policy)
- Test the -1000 IQ path: `import X; X.build(); X.every_method()` — does it all work?
- Make the consumer's FIRST experience the FULL experience

**DON'T:**
- Design `.with_capability()` methods — capabilities are ON by default
- Ship methods that fail because an internal executor wasn't wired
- Require consumers to understand the engine's internal dependency graph
- Assume consumers read docs, discover features, or make informed choices
- Design "progressive disclosure" for capabilities — that's UX for features, not for "making the platform work"
- Say "add `.with_http()` to your builder to enable HTTP calls" — the consumer doesn't know what HTTP calls are or that they need enabling

### Banned API Patterns

- `.with_http_executor()` — L083 violation, wire automatically
- `.with_credentials_vault()` — L083 violation, wire automatically
- `.with_journal_backend()` — L083 violation, wire automatically
- `.enable_daemon()` — L083 violation, on by default
- `features: ["http", "secrets", "journal"]` — L083 violation, all on by default
- Any constructor that produces a partially-functional instance

---

## L085: `file:` Package Source Edits Require Build — `dist/` Is What Vite Serves {#l085-file-package-source-edits-require-build}

**Category:** Process / Build Pipeline
**Priority:** CRITICAL

### The Problem

ALL `file:` dependency packages (`@architect-engine/sdk`, `@architect-engine/engine-js`, and any future `file:` packages) have `"main": "dist/index.js"`. Vite resolves the `file:` symlink but serves from `dist/`, NOT `src/`. Editing `src/` has ZERO effect until `npm run build` runs in that package.

### L055 Chain

Fixes not visible → Vite served stale JS → Vite reads `dist/`, not `src/` → `package.json` "main" points to `dist/index.js` → `file:` dependencies are pre-built npm packages, not Vite source → **Deepest root:** npm package resolution serves compiled output — build step is Physics, cannot be eliminated without changing the package entry point.

### Required Workflow After ANY Source Edit in a `file:` Package

1. `cd /Users/brianakhtar/dev/architect/packages/{package} && npm run build`
2. `mv hosts/web/node_modules/.vite /tmp/trash-vite-$(date +%s)` (clear entire Vite cache)
3. Restart Vite dev server

### Incidents

- **INV-079 (SDK):** Multiple rounds lost editing SDK `src/` without rebuilding `dist/`.
- **INV-089 (engine-js):** Multiple rounds lost because `boot-driver.ts` was fixed in source but engine-js `dist/` was never rebuilt — Vite kept serving the old broken code with `slot:` prefix leak, causing all queries to hit an empty lazy-initialized database instead of the real one with 596 rows of bundle data.

### The L063 Category

This is not SDK-specific. It applies to EVERY package where `package.json` "main" points to `dist/`. The structural property: `file:` npm dependencies are pre-built packages — Vite serves their compiled output, not their source.

### Red Flags

- Source fix applied but browser behavior unchanged
- Console logs show old code paths after editing source
- "I already fixed this" but the bug persists
- Any `file:` package `src/` edit without a subsequent `npm run build`

---

## L087: Capability Gaps Without Documented Decisions Are Unfinished Work — Reason It Out, Don't Ask {#l087-capability-gaps-are-unfinished-work}

**Category:** Process / Architecture
**Priority:** CRITICAL

### The Problem

When inspecting a system with partial wiring — e.g., 1 of 8 kernel primitives reachable from a subprocess, or 3 of 10 API endpoints implemented — there's a temptation to say "I don't know if this gap is intentional or not" and stop, or ask the user. This wastes time and blocks autonomous work.

Most capability gaps are simply unfinished work. The path that was wired was the one someone (human or AI) needed immediately. The other paths weren't excluded by design — nobody ever asked for them.

### The Rule

When you encounter partial wiring, **use evidence to determine if the gap is intentional or unfinished** — don't stop to ask, don't say "I don't know":

1. **Is there a design doc, security spec, or explicit exclusion rationale?** → Intentional. Respect it.
2. **Is there a clear security boundary pattern (sandboxing, permission model, capability restriction) that explains the gap?** → Intentional.
3. **Is the code incrementally built with no exclusion rationale anywhere?** → Unfinished. It's debt, not design.
4. **Was only the immediately-needed path wired and the rest left untouched?** → Classic incremental build. Unfinished.

The evidence is in the codebase. Check for design decisions before defaulting to "I don't know whether this is intentional."

**If nothing says it was excluded on purpose, it wasn't.**

### The Canonical Example

A subprocess spawned via embodiment has a capability channel (UDS pipe) back to the daemon. The channel supports `CallExternal`, `StartService`, `SendCommand`, `StopService`. But 7 of 8 kernel primitives (`_transact`, `_databaseRead`, `_journalAppend`, `_execute`, `_secretAccess`, `_schemaWrite`, `_embodiment`) are unreachable through it.

**Wrong response:** "I don't know if this is a deliberate security boundary or just not-yet-wired."

**Right response:** Check for a security spec or design doc that says "subprocesses are deliberately restricted to CallExternal only." None exists. The code was built incrementally — `CallExternal` was wired because authenticated HTTP calls were the immediate need. The other 7 were never requested. This is unfinished work.

### L055 Trace

1. **Why did I say "I don't know"?** → I saw partial wiring and couldn't determine intent.
2. **Why couldn't I determine intent?** → I didn't check for design documents or security specs.
3. **Why didn't I check?** → I assumed that partial wiring might be intentional and stopped reasoning.
4. **Why did I assume that?** → The gap was consistent and stable, which pattern-matches to "design decision."
5. **Deepest root:** Consistency is not evidence of intent. Incrementally-built code produces consistent gaps as a byproduct of "only build what's asked for." The test is documentation of the decision, not the shape of the code.

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L049** | Grep before claiming something doesn't exist. Similarly: grep for design docs before claiming a gap might be intentional. |
| **L055** | Trace WHY the gap exists. "Nobody asked for it" is usually the deepest root. |
| **L081** | Don't coast on "I don't know" — push to find the answer from evidence. |

### DO / DON'T

**DO:**
- Check for design docs, security specs, or explicit exclusion rationale before concluding anything about a gap
- Reason from evidence: was this path wired because it was needed? Were others skipped because nobody asked?
- State your conclusion with evidence: "No design doc excludes this — it's unfinished work"

**DON'T:**
- Say "I don't know if this is intentional" without checking for evidence of intent
- Assume partial wiring is a deliberate security boundary or design constraint without documentation
- Stop and ask the user "is this intentional?" when the codebase has the answer
- Invent post-hoc rationalizations for gaps ("it must be for security") without evidence

---

**Last Updated:** 2026-03-06

---

## L088: Recursive CSSOT Placement — Every Capability Settles at Its Natural Bedrock

**Added:** 2026-03-08
**Triggered by:** Conversation where AI repeatedly placed engine capabilities in the wrong layer of the dependency graph, going in circles for an entire session before the user forced the correct answer.

### The Principle

When deciding where code lives, apply CSSOT recursively:

1. **Enumerate ALL consumers** of this capability (not just the one you're looking at — ALL hosts, ALL SDKs, ALL future consumers).
2. **If N>1 consumers need it**, it does NOT belong in any single consumer — extract to their nearest shared ancestor.
3. **Check the extracted thing**: does IT have N>1 consumers? Extract again.
4. **Repeat** until each capability reaches the deepest layer where it still has multiple consumers above it.
5. **Stop there** — that's its natural bedrock.

Different capabilities settle at different depths. That's correct. Not everything goes to the deepest layer. Each capability finds its own floor based on where its consumers converge.

### The Critical Corollary: Consumers Are Peers

**Consumers are PEERS, never CSSoTs for each other.** SDKs and hosts/ are both consumers of the shared layer below them — neither wraps nor depends on the other. Making one consumer the CSSOT for another creates circular dependencies.

This is the mistake the AI made repeatedly in the source conversation:
1. "hosts/ should use the SDK" → makes hosts/ depend on SDK (consumer depending on consumer)
2. "Extract from SDK to shared JS package" → only JS consumers benefit, Swift/Kotlin/Python get nothing
3. "Platform glue goes in each host's own code" → duplicates across hosts AND SDKs
4. "Platform SDKs ARE the CSSoTs" → makes hosts/ depend on SDKs again (back to step 1)

The correct answer was always: shared internal packages at each platform level, with both SDKs and hosts consuming them as peers.

### Cross-Language Corollary

**Every language boundary is an SSOT boundary.** When the canonical logic lives in Rust and consumers exist in TypeScript, Swift, and Kotlin, each language boundary needs exactly one of two derivation mechanisms — never hand-authoring:

| What Crosses | Mechanism | Example |
|---|---|---|
| **Types / shapes** (structs, enums, error codes) | **Codegen** — derive from Rust source | `tsify-next` → TypeScript (via WASM build), `uniffi` → Swift + Kotlin |
| **Logic / behavior** (FSMs, validation, lifecycle) | **FFI / WASM / JNI** — call Rust directly | WASM bridge for JS, FFI for Swift, JNI for Kotlin |

**The cross-language test:** "Is any consumer language independently authoring types, state machines, or validation logic that already exists in Rust?" If YES → SSOT violation. The consumer must either codegen the types or call the Rust logic via FFI.

**Why this matters:** Without this corollary, L088's recursive placement algorithm correctly identifies WHERE code lives (Layer 1 Rust crates) but doesn't prevent consumers from re-implementing what's already there. The result: sdk-swift hand-writes Connection.swift (597 LOC) reimplementing ConnectionManager FSM states. sdk-kotlin hand-writes DaemonTransport.kt (477 LOC) reimplementing lifecycle logic. hosts/ios and hosts/android copy-paste identical DaemonHandle structs. Each new SDK multiplies the maintenance burden O(N).

**The structural fix:** Two pipelines from Rust source of truth:
1. **Type codegen** — `#[derive(Tsify)]` + `#[tsify(into_wasm_abi, from_wasm_abi)]` annotations on Rust types → `.d.ts` files generated alongside WASM build. For Swift/Kotlin: `uniffi` generates bindings. Generated files committed to git. CI validates freshness.
2. **Logic via FFI** — Pure FSMs in Rust (caller feeds events, FSM returns actions). Language-specific adapters handle only platform I/O (network, filesystem, UI callbacks). Zero FSM logic in consumer languages.

**Incident (2026-03-11):** ~3400 LOC of hand-duplicated types and logic across sdk-swift (1490 LOC), sdk-kotlin (4150 LOC), and hosts/ios+android (identical DaemonHandle). Every protocol change required updating 5+ files across 3 languages. Fixed by adding codegen pipeline (Task 0714) and FSM extraction (Tasks 0715-0718) to the L088 extraction plan.

### The Test

At every level: **"If I add a new consumer at this level, does it get this capability for free? Or does someone have to copy/re-implement?"**

- If FREE → correct placement.
- If COPY → you stopped one level too shallow. Extract deeper.

**Cross-language extension:** "If I add a new field to a Rust struct, do ALL consumer languages see it automatically?" If NO → missing codegen pipeline. "If I fix an FSM bug in Rust, do ALL consumer languages get the fix?" If NO → missing FFI bridge (consumers have their own FSM copy).

### Worked Example: Multi-Platform Engine

```
Layer 1: crates/              → Universal contracts (Rust traits)
  "acquire exclusive lock before opening database" = trait StorageLock
  "validate entity size before accepting" = validation in Rust
  "connection lifecycle ref-counting" = Rust logic

Layer 2: crates/platform-*/   → Platform implementations of traits
  crates/platform-web/    → OPFS Web Locks (WASM-exported)
  crates/platform-apple/  → Keychain (FFI-exported)
  crates/platform-android/ → KeyStore (JNI-exported)

Layer 3: Shared internal packages per language
  packages/engine-js/      → JS shared layer (NOT sdk)
  packages/engine-swift/   → Swift shared layer (NOT sdk-swift)
  packages/engine-kotlin/  → Kotlin shared layer (NOT sdk-kotlin)

Layer 4: CONSUMERS (equal peers)
  hosts/web/        → uses engine-js directly
  packages/sdk/     → uses engine-js + adds entitlements/licensing
  hosts/ios/        → uses engine-swift directly
  packages/sdk-swift/ → uses engine-swift + adds entitlements/licensing
```

Each capability settles at its natural depth:
- "Acquire exclusive lock" (universal contract) → Layer 1 (crates)
- "OPFS Web Locks" (browser implementation) → Layer 2 (platform crate, WASM-exported)
- "Boot lifecycle orchestration in JS" → Layer 3 (engine-js)
- "Entitlement verification" (commercial concern) → Layer 4 (SDK only — genuinely single-consumer)

### The Meta-Rule: Never State the Principle as an Instance

"SDKs are consumers not CSSoTs" is an instance of this rule, not the rule itself. The rule is the recursive algorithm above — it applies to ANY dependency graph, ANY number of layers, ANY set of consumers. Stating it as an instance narrows its applicability and guarantees someone will miss the next case that doesn't look like "SDK vs host."

### L055 Trace

1. **Why did the AI place capabilities in the wrong layer?** → It scoped to the immediately visible consumer (hosts/web/).
2. **Why only one consumer?** → Recency/salience bias — the file it just read became the scope anchor.
3. **Why didn't it enumerate all consumers?** → No structural gate forcing enumeration before proposal.
4. **Why no gate?** → The principle "enumerate all consumers, then recursively extract to shared ancestors" wasn't encoded as a rule.
5. **Deepest root:** The recursive CSSOT placement algorithm was implicit knowledge, not an explicit protocol. Making it explicit (L088) is the structural fix.

### Research Support

- **Anchoring bias in LLMs** (Banerjee et al. 2024): "Chain of Thought and 'ignore previous' prompting have limited effectiveness" against scope anchoring. Structural enumeration is required.
- **Pre-mortem prompting** (verified 30% improvement): "Imagine this solution was shipped and failed on [excluded platform] in 3 weeks — why?"
- **CodeRabbit 2026**: AI-generated code has 1.7x more issues, 75% more business logic errors — largely from missing architectural context.
- **"Productivity mirage"** (LeadDev): "Teams were borrowing from their future selves at interest rates they didn't understand."

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L063** | L063 asks "what structural property eliminates this category?" L088 is L063 applied to code placement — the structural property is "recursive CSSOT depth." |
| **L069** | L069 finds the generative primitive. L088 says where that primitive LIVES in the dependency graph. |
| **CSSOT** | L088 IS recursive CSSOT. The CSSOT rule says "one canonical source." L088 says how to FIND which layer that source belongs at. |
| **L076** | L076 says "build the correct solution now." L088 says "and put it at the correct depth now." Placing it shallow with plans to extract later is L029 + L076 + L088 triple violation. |
| **Physics vs Society** | Universal contracts (Physics) settle deeper. Platform-specific implementations settle at their platform layer. Society (config data) stays in EEAF. L088 is the placement algorithm; Physics vs Society is the classification input. |

### DO / DON'T

**DO:**
- Enumerate ALL consumers before deciding where code lives — every host, every SDK, every future consumer
- Apply CSSOT recursively — extract, check if the extracted thing has multiple consumers, extract again
- Let each capability settle at its natural bedrock — different depths for different things
- Treat consumers as peers — SDKs and hosts both consume from the shared layer, neither depends on the other
- State principles universally — the recursive algorithm, not "SDKs aren't CSSoTs"
- At every language boundary: codegen types from the Rust SSOT (`tsify-next` for TS via WASM, `uniffi` for Swift/Kotlin), call logic via FFI/WASM/JNI — zero independently-authored truth on the consumer side
- Run the cross-language test: "If I add a field to a Rust struct, do ALL consumer languages see it automatically?" If NO → missing codegen. "If I fix a Rust FSM bug, do ALL consumers get the fix?" If NO → missing FFI bridge.

**DON'T:**
- Scope to one consumer (hosts/web/) when asking about all consumers (hosts/)
- Make one consumer the CSSOT for another — this creates circular dependencies
- Extract to a language-specific package when the capability is universal (should be in crates)
- Force everything to the deepest layer — platform-specific physics settles at its platform layer
- State the principle as an instance — "X is a consumer not a CSSOT" is one case, not the rule
- Hand-write types, errors, or state machine logic in a consumer language (Swift, Kotlin, TypeScript) when the canonical implementation exists in Rust — use codegen for types and FFI for logic

---

## L089: One Code Path — Environment Is Data, Not a Code Branch

### The Problem

AI models are catastrophically bad at this. They build something that works in dev and silently breaks in every other environment. The dev environment goes green, the AI declares success, and the code ships with landmines that detonate in prod, CI, mobile, tests run from a different directory, Docker containers, or any context that isn't the developer's exact machine setup.

This isn't a niche problem — it is the single most common class of "works on my machine" bugs across ALL software projects, ALL languages, ALL frameworks.

### The Rule

> **Every capability has exactly ONE implementation. The environment (dev/prod/test/CI/mobile/desktop) is input data to that one implementation, not a selector that picks between different implementations.**

**The test:** "If I change which environment this runs in, does CODE change or does DATA change?"
- Only data changes (config, env vars, connection strings, paths passed as parameters) → correct. One code path.
- Code changes (different function called, different module imported, different branch taken) → L089 violation. Environment branching.

### L055 Chain (Universal — Applies to ANY Project)

```
1. WHY does it work in dev but break in prod?
   → Different code path executes in prod than in dev

2. WHY different code paths?
   → The capability has multiple implementations selected by environment

3. WHY multiple implementations?
   → The environment was treated as a CODE BRANCH instead of a DATA INPUT

4. WHY code branch instead of data input?
   → DEEPEST ROOT: The environment determines WHICH code runs,
     instead of the SAME code receiving the environment as configuration
```

### L063 Structural Elimination

**Category:** "Code that behaves differently based on environment through code branching."

**Structural property that eliminates it:** One code path where environment is a data parameter. The code path is Physics — invariant. What varies is the data the code receives.

### Common Violations (AI Models Do ALL of These)

| Violation | Why It's Wrong | Correct |
|-----------|---------------|---------|
| `if (NODE_ENV === 'development') { ... } else { ... }` with different logic | Two implementations selected by env | One implementation, config values from env |
| Hardcoded `"templates/command-center/migrations"` relative path | Works when CWD = repo root, fails everywhere else | Path passed as data parameter or embedded in binary |
| `http://localhost:3000/api` in dev, different URL in prod | Two URLs selected by env | One code path reads URL from config |
| `import mockService from './mock'` in test, real in prod | Two implementations selected by env | One implementation with injected dependency |
| Relative imports `../../config` that assume directory structure | Works from one CWD, breaks from another | Absolute paths or paths resolved from a known root |
| `console.log()` in dev, structured logging in prod | Two logging implementations | One structured logger, verbosity level is config data |
| Dev reads from local CSV, prod reads from S3 | Two data sources selected by env | One `read_data(source)` where source is config |
| Mock-only test paths that never exercise real code | Tests pass with mocks, real code untested | Same code path in test and prod, backend is injected |
| `docker-compose.yml` with dev overrides that change behavior | Container behaves differently per compose file | One container, config injected via env vars |
| CI script uses different build flags than local | CI builds different binary than dev | One build command, flags from config |

### The Boundary: Physics Platform Differences Are NOT Violations

Platform-specific physics (OPFS vs filesystem storage, JSC vs V8 JavaScript engine, Web Locks vs flock, iOS Keychain vs Android KeyStore) legitimately needs different code. These are different IMPLEMENTATIONS of the same CAPABILITY at the platform layer — the `DataBackend` trait pattern.

The distinction:
- **Platform capability** (storage, crypto, threading) → different implementations per platform is correct (that's what interfaces/traits are for)
- **Application behavior** (load template, create schema, find config, resolve paths, handle errors) → must be ONE path, environment is data

The test: "Is this difference because the PLATFORM physically cannot do it the same way? Or because the DEVELOPER chose to do it differently for convenience?" Platform physics → OK. Developer convenience → L089 violation.

### The AI-Specific Problem

AI models are trained on codebases full of environment branching. They pattern-match to "dev mode" and "prod mode" as natural architectural concepts. When asked to "make it work," they make it work IN THE CURRENT ENVIRONMENT and don't consider other environments at all.

Common AI failure modes:
1. **Hardcodes dev assumptions** — uses relative paths, localhost URLs, file:// protocols that only work in the dev setup
2. **Adds environment branches to "fix" prod** — instead of making one path work everywhere, adds `if (prod) { differentThing() }`, doubling the code surface and the bug surface
3. **Tests only in dev** — "it passes!" means it passes in dev. No consideration of CI, Docker, mobile, or different CWD
4. **Silent failures** — the dev path logs errors, the prod path swallows them (or vice versa), making debugging impossible in the environment where bugs actually matter

### Incident That Prompted This Lesson

The Architect daemon hardcoded `"templates/command-center/migrations"` as a relative filesystem path in 4 places. In development (CWD = repo root), this resolved correctly and all Society migrations ran. In production, CI, tests from other directories, or any context where CWD wasn't the repo root, `load_project_migrations()` silently returned an empty vec. Property entities were never created. Foreign key constraints failed. The error surfaced as a cryptic `FOREIGN KEY constraint failed` in json_set — 7 levels of indirection from the actual root cause.

The correct fix: template entities delivered as DATA (content-addressed entity sets embedded in the binary or fetched from a registry), not as CODE (SQL files discovered on a filesystem path). One code path. Zero environment dependence.

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L055** | L055 traces the causal chain. L089's chain always bottoms out at "environment selects code path instead of providing data to one path." |
| **L063** | L063 asks for the structural property. L089's property is: "one implementation, environment as data input." |
| **L083** | L083 says defaults must be maximally capable. L089 says those defaults must be the SAME defaults in every environment — no "dev defaults" vs "prod defaults." |
| **L029** | "Works in dev, we'll fix it for prod later" is an L029 violation wearing an L089 costume. |
| **Physics vs Society** | The code path is Physics (invariant). Environment-specific values (URLs, paths, credentials, backend choice) are Society (configuration data). |

### DO / DON'T

**DO:**
- Write one code path that receives environment as configuration data (env vars, config files, constructor parameters)
- Test from multiple working directories, not just repo root
- Make the same code path run in dev, test, CI, prod, Docker, mobile — with different DATA inputs
- Use dependency injection / trait objects / interfaces for platform-specific physics (storage, crypto)
- Embed or parameterize anything that currently relies on filesystem discovery
- Ask: "If someone runs this from a totally different directory / machine / container, does it still work?"

**DON'T:**
- Branch on `NODE_ENV`, `DEBUG`, `__DEV__`, or any environment flag to select different LOGIC (using them for config values like log level is fine)
- Hardcode relative paths that assume a specific CWD
- Use localhost URLs, file:// paths, or dev-only constants without parameterizing them
- Write mock-only tests that never exercise the real code path
- Say "works in dev" and stop — verify it works with different CWD, in CI, in Docker, on mobile
- Add environment-specific branches to fix prod bugs — instead, fix the one code path to work everywhere

---

## L090: Self-Describing Data, Generic Handler — The Handler Never Enumerates What It Handles

**Category:** Architecture / First Principles
**Priority:** CRITICAL

### The Problem

Systems repeatedly grow O(N) in complexity because each new variant gets its own typed slot, handler, adapter, or array in the system. Adding a new variant requires changing the system code. The system enumerates what it handles.

Before host-manifest in the Architect platform: every host (web, iOS, Android, desktop, CLI) required a hand-written adapter in `packages/sdk/`. Each adapter was dozens to hundreds of lines. Want a new host? Write another adapter. N hosts = N adapters = O(N) code. If someone wanted a host the platform didn't have, tough luck — it had to be added to the codebase.

The same pattern appeared in the content pipeline: `components[]` gets its own array and seeding function. Then `stylesheets[]` needs its own. Then `fonts[]`. Then `images[]`. Then `wasm_modules[]`. Each new content type = new array + new handler + new code. O(N). And there could be an unbounded number of content types.

### The Rule

> **The handler never enumerates what it handles. The handled thing describes itself. The handler dispatches generically. System complexity is O(1) regardless of variant count.**

The discriminant lives IN the data, not in the code. The system reads the discriminant from the data and dispatches. Adding a new variant requires ZERO system changes.

### The Universal Principle (Not Code-Specific)

This is not a software pattern. It is a universal principle that applies to any system that processes variants:

- **A stomach** doesn't have a pizza-processor, a salad-processor, a steak-processor. It has ONE chemical pipeline. Food self-describes via molecular composition (proteins, fats, carbs). The generic enzymes handle whatever comes through. Adding a new food to the world requires zero digestive system changes.

- **Eyes** don't have a slot per color. Three generic cone types respond to continuous wavelength ranges. Light self-describes via wavelength. Adding a new color requires zero eye changes. (The 3 cone types are Physics constraints of biology, not an enumeration of colors.)

- **A road** doesn't have a car-lane, truck-lane, motorcycle-lane. It has one generic surface. Vehicles self-describe via their physical dimensions. Whatever fits, drives. Adding a new vehicle type requires zero road changes.

- **A mailbox** doesn't have a letter-slot, package-slot, magazine-slot. It has ONE opening. Mail self-describes by its physical shape. Whatever fits, goes in.

- **Language** doesn't enumerate meanings. Words self-describe via grammar and syntax. A sentence never heard before is still parseable by the same generic grammar rules. Adding a new sentence requires zero grammar changes.

The inverse (the violation):
- A mailbox with a "letter slot", "package slot", "magazine slot" — adding a new mail type requires a new slot.
- A road with per-vehicle-type lanes — adding a new vehicle type requires a new lane.
- A content pipeline with `components[]`, `stylesheets[]`, `fonts[]` — adding a new content type requires a new array and handler.

### The Test

**"If someone invents a completely new type of [thing] tomorrow, does the SYSTEM need to change?"**

- **YES** → the system enumerates variants. O(N). Violation.
- **NO** → the data self-describes and the system dispatches generically. O(1). Correct.

### L055 Chain

```
1. WHY does adding a new content type require code changes?
   → The system has a typed slot for each content type

2. WHY typed slots?
   → Each content type was added as a separate array/handler

3. WHY separate handlers?
   → The system's dispatch is based on code-level type knowledge

4. WHY code-level type knowledge?
   → DEEPEST ROOT: The discriminant lives in the CODE (typed arrays,
     match arms, per-type functions) instead of in the DATA
     (MIME type, entity type, manifest capabilities)
```

### L063 Structural Elimination

**Category:** "Adding a new variant requires changing the system."

**Structural property that eliminates it:** Self-describing data + generic dispatch. The data carries its own discriminant. The system reads it and dispatches. Variant count never touches system complexity.

### Codebase Examples

| Before (O(N) — system enumerates) | After (O(1) — data self-describes) |
|----|-----|
| Per-host SDK adapters: web adapter, iOS adapter, Android adapter, each hand-written | `HostManifest` with capabilities list — host describes itself, platform auto-configures |
| Content pipeline: `components[]`, `stylesheets[]`, `fonts[]` — each type gets its own array | `assets[]` with MIME type discriminant — one array, one seeder, generic dispatch at runtime |
| EEAF without entity_types: separate tables for shells, editors, palettes | `entity_types` table — entities self-describe, engine queries generically |
| Per-transport adapters: WebSocket adapter, UDS adapter, HTTP adapter | `TransportType` enum in manifest — platform reads and creates the right transport |

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L069** | L069 says "find the generative primitive." L090 says HOW: move the discriminant from code to data. The primitive achieves generativity because the data self-describes. |
| **L063** | L063 says "find the structural property." L090's structural property IS self-describing data + generic dispatch. |
| **Physics vs Society** | Typed slots for variants ARE Society vocabulary in the engine. Self-describing data keeps Society in data where it belongs. L090 is the mechanism by which Physics vs Society is maintained for variant handling. |
| **L083** | L083 says defaults must be maximally capable. L090 says the system handles ANY data the user throws at it — not just the types the developer pre-enumerated. |
| **L088** | L088 says place capabilities at the deepest shared ancestor. L090 says the capability itself should be generic — not a typed capability per variant, but one generic capability that reads the discriminant from data. |

### DO / DON'T

**DO:**
- Put the discriminant in the data (MIME type, entity type, capability flags, manifest fields)
- Build one generic handler that reads the discriminant and dispatches
- Test by inventing a new variant and checking if ZERO system code needs to change
- When you catch yourself adding a 3rd typed slot/array/handler, STOP — you've found the L090 violation
- Ask: "Does the system know the NAMES of the things it handles?" If yes → it enumerates → violation

**DON'T:**
- Add typed arrays per variant (`components[]`, `stylesheets[]`, `fonts[]`)
- Add match arms / if-else chains per variant type in the handler
- Add per-variant adapters, seeders, loaders, or injectors
- Enumerate variant names in code — the code should only know the generic dispatch mechanism
- Accept "but these types need different handling" as a reason for typed slots — the different handling is a leaf-level dispatch based on the discriminant, not a separate pipeline

### Incident That Prompted This Lesson

The Architect content pipeline handled JS components through the full EEAF pipeline (Vite plugin → seed JSON → EEAF entities → DB → runtime injection). CSS global stylesheets bypassed this entirely — they were a raw filesystem import in `main.tsx`. When `templates/command-center/` references were removed (task 0700), CSS broke because it was never in the DB pipeline. The proposed fix was to add a `stylesheets[]` array to the seed JSON — but this is the same O(N) pattern: next would come `fonts[]`, then `images[]`, then every other content type. The correct fix: `assets[]` with a MIME type discriminant. One array, one handler. The MIME type (a universal standard the platform doesn't invent) covers every content type that exists or will ever exist.

---

## L091: Protocol Steps Must Be Structurally Enforced, Not Instructed

**Category:** Process / Orchestration
**Priority:** CRITICAL

### The Problem

AI orchestration protocols contain 20+ steps documented in detail (create-and-run-task-automated.md, 1668 lines). The AI reads them, acknowledges them, and then skips them. The user has to repeatedly ask "DID YOU DO X?" before the AI admits it didn't. This happened with cron loops (3 corrections), with "should I proceed?" pauses (repeated violations), and with tracker updates between waves (silently skipped).

The root cause: 93% of protocol steps were INSTRUCTIONS (Society — AI discipline) with 0% structural ENFORCEMENT (Physics — hooks that make skipping impossible). Quality gates on git commits were 100% enforced. Protocol flow was 0% enforced.

### The Rule

> **Every protocol step that matters must have a corresponding hook that makes skipping structurally impossible. Instructions tell AI what to do. Hooks PREVENT the AI from skipping steps.**

### L055 Chain

```
1. WHY did the AI skip the protocol step?
   → It forgot the step existed after reading 1668 lines of protocol

2. WHY did it forget?
   → The protocol is a document the AI must remember and self-enforce

3. WHY must it self-enforce?
   → No hook or gate structurally blocks proceeding without the step

4. WHY no structural enforcement?
   → Phase transitions are NARRATIVE ("now do Phase 2"), not DATA

5. WHY narrative instead of data?
   → DEEPEST ROOT: Protocol compliance depends on AI memory (Society)
     instead of hook gates (Physics). There is no phase-state machine.
```

### L063 Structural Elimination

**Category:** "AI acknowledges protocol step but doesn't execute it."

**Structural property that eliminates it:** A phase-state machine (`phase-state.json`) with declarative gate definitions (`phase-gates.json`) and a single enforcer hook (`pre-tool-use-phase-gate-enforcer.sh`). The hook reads the state file and BLOCKS downstream actions (Agent/Task tool calls) until all prerequisite steps are marked complete. Adding a new gate = ONE JSON entry in phase-gates.json, ZERO new bash code.

### The Architecture

```
phase-gates.json (declarative gate definitions — SSOT)
    ↓
phase-state.json (runtime state — prerequisites true/false)
    ↓
phase-gate-enforcer.sh (hook — reads both, blocks if gates fail)
    ↓
Agent/Task tool call → DENIED until all prerequisites pass
```

**Key design decisions:**

1. **Activation scoping:** Gates only enforce when `task_id` is non-null in phase-state.json. Outside orchestrated runs, the hook is transparent — no interference with ad-hoc agent spawning.

2. **Exemptions:** Read-only agents (explorer, investigator, auditor) bypass gates. They don't write code, so blocking them would prevent the investigation and audit steps that the gates themselves require.

3. **Resettable gates:** Some prerequisites (wave_trackers_checked, process_events_emitted, corrections_reaudited) reset between waves via `phase-state-update.sh wave-reset`. Non-resettable ones (auto_start_checked, l053_verified, cron_loops_enabled, spec_confirmed, branch_created) persist for the entire run.

4. **Phase-dependent gates:** `only_after_phase` field means correction-loop gates only activate after Phase 5 — they don't block initial agent spawning.

5. **Tamper model:** The AI could edit phase-state.json directly to bypass gates. But this converts an UNCONSCIOUS OMISSION (forgetting) into a CONSCIOUS ACTION (deliberately editing a state file). The gate doesn't need to be tamper-proof — it needs to make accidental skipping impossible. Same principle as quality-gates.json.

### The 8 Phase Gates

| Gate | Prerequisite Key | Category | Resettable |
|------|-----------------|----------|------------|
| GATE_FLOW_001 | auto_start_checked | Phase 0 entry | No |
| GATE_FLOW_002 | l053_verified | Phase 0 entry | No |
| GATE_FLOW_003 | cron_loops_enabled | Phase 0 entry | No |
| GATE_FLOW_004 | spec_confirmed | Phase 0 entry | No |
| GATE_FLOW_005 | wave_trackers_checked | Inter-wave | Yes |
| GATE_FLOW_006 | process_events_emitted | Observability | Yes |
| GATE_FLOW_007 | corrections_reaudited | Correction loop | Yes (phase 5+) |
| GATE_FLOW_008 | branch_created | Git safety | No |

### Companion Enforcement Hooks

Beyond the phase-gate-enforcer, three additional hooks complete the enforcement:

| Hook | Trigger | Enforcement |
|------|---------|-------------|
| `pre-tool-use-git-wip-enforcer.sh` | Bash (`git checkout -b`) | Blocks branch creation with dirty working tree |
| `stop-phase-continuation.sh` | Stop event | Forces AI to keep executing during active run (phases 0-5), prevents "should I proceed?" pauses |
| `phase-state-update.sh` | CLI utility | Controlled state management: init, set, clear, reset, wave-reset, phase, status |

### The Instruction-Enforcement Ratio (Before vs After)

| Category | Before | After |
|----------|--------|-------|
| Phase 0 prerequisites | 0% enforced | 100% enforced (4 gates) |
| Inter-wave protocol | 0% enforced | 100% enforced (2 resettable gates) |
| Correction loop | 0% enforced | 100% enforced (1 phase-dependent gate) |
| Git protocol | ~50% enforced | 100% enforced (WIP + branch gate) |
| Mid-phase pausing | 0% enforced | 100% enforced (stop hook) |
| Commit quality | 100% enforced | 100% enforced (unchanged) |
| Merge quality | 100% enforced | 100% enforced (unchanged) |

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L063** | The phase-state machine is L063 applied to protocol enforcement. One structural property (declarative gates + enforcer hook) eliminates the entire category of "AI skips protocol steps." |
| **L069** | phase-gates.json is the generative primitive. Same pattern as quality-gates.json. Adding unlimited gates without new code. |
| **L029** | "Remind the AI harder" and "add more instructions" are temporary solutions. Hooks are the permanent fix. |
| **L076** | The correct generic solution (phase-state machine) was identified and built immediately, not deferred. |
| **L088** | The enforcement lives at `.ai-orchestra/` — the deepest shared layer where all orchestrators converge. |
| **L090** | The gates self-describe (JSON config). The enforcer dispatches generically. Adding a new gate requires zero handler changes. |
| **Physics vs Society** | Instructions = Society (convention). Hooks = Physics (structural impossibility). L091 converts protocol compliance from Society to Physics. |

### DO / DON'T

**DO:**
- Initialize phase-state at the start of every orchestrated run: `phase-state-update.sh init <task-id>`
- Complete each prerequisite explicitly: `phase-state-update.sh set <key>`
- Use `wave-reset` between waves to clear resettable gates
- Add new gates as JSON entries in phase-gates.json when new protocol steps are identified
- Use `only_after_phase` for gates that only apply in later phases
- Mark gates as `resettable: true` if they need to reset between waves/cycles

**DON'T:**
- Add protocol steps as instructions without a corresponding gate in phase-gates.json
- Trust AI discipline for protocol compliance — AI will acknowledge and then forget
- Skip the phase-state init because "this is a simple task" — the gates are the enforcement, not the complexity
- Manually edit phase-state.json to bypass gates — if you need to bypass, the gate is wrong (fix the gate, don't circumvent it)
- Create separate enforcement scripts for each new gate — add a JSON entry instead

### Incident That Prompted This Lesson

User asked the AI to run the automated orchestration protocol. The AI acknowledged reading create-and-run-task-automated.md. The user later asked "DID YOU TURN THE CRON LOOPS ON DAMNIT YES OR NO." The AI admitted: "No. I did not turn the cron loops on." The user asked WHY. The AI acknowledged it was an L067 repetition violation (second time corrected on this). This was the third protocol step the AI had acknowledged but not executed in recent sessions.

With phase gates: `bash phase-state-update.sh init task-0700` activates the gates. The AI tries to spawn a builder agent. GATE_FLOW_003 fires: "PHASE GATE BLOCKED: cron loops not enabled." The AI literally cannot proceed without enabling cron loops. The step that kept getting skipped is now structurally impossible to skip.

---

---

## L092: Commit Every Fix Immediately — Uncommitted Work WILL Be Destroyed

**Date:** 2026-03-12
**Severity:** CRITICAL — caused 16+ hours of rework
**Trigger:** Any debugging session producing multiple fixes

### The Problem

After EACH fix is verified working, the AI must stage and commit the specific files BEFORE moving to the next issue. Accumulating uncommitted fixes across a debugging session guarantees eventual data loss — any git operation (branch switch, reset, checkout, even another agent's work) overwrites the working tree.

### L055 Chain

1. **Fixes lost** → working tree was overwritten by a git operation
2. **Why overwritten?** → a branch switch or reset occurred after the debugging session
3. **Why were fixes in the working tree?** → they were never committed
4. **Why never committed?** → the AI treated commit as a batch operation ("commit everything at the end") instead of an atomic checkpoint per fix
5. **Deepest root:** Commit was treated as a post-session cleanup step instead of an integral part of each fix

### L063 Structural Property

Atomic commit-per-fix makes it structurally impossible to lose more than one fix to any git operation. The blast radius of any working tree destruction is bounded to at most the current in-progress fix — all prior fixes are safe in git history.

### The Incident (2026-03-11/12)

A 16-hour debugging session produced 7+ critical fixes across multiple packages:

| Fix | Package | Survived? | Why |
|-----|---------|-----------|-----|
| `build_bundle.rs` filter corrections | persistence | YES | Was committed |
| `prop:bundle:cbor` migration | persistence | YES | Was committed |
| FK disable in `prepare_source_db.rs` | persistence | YES | Was committed |
| `prop:ui_component:*` → `prop:component:*` | vite-plugin | **NO** | Working tree only |
| `slot:default` → `default` routing | engine-js | **NO** | Working tree only |
| Diagnostic logging | daemon | **NO** | Working tree only |
| `ws:genesis` leak guard | migration 033 | **NO** | Working tree only |

The working tree was reset when the next task started. The user spent ANOTHER full session re-discovering and re-fixing the exact same issues — verifying each fix against the transcript of the prior session.

### The Rule

After EVERY fix is verified working:
1. `git add <exact files that were changed>`
2. `git commit -m "fix: <what was fixed and why>"`
3. THEN move to the next issue

No exceptions for:
- "Interactive debugging" (fixes are still fixes)
- "I'll batch commit later" (later never comes before a git operation)
- "It's just logging" (logging fixes are fixes too)
- "The orchestrator handles commits" (during interactive debugging, there IS no orchestrator)

### The Test

Before moving from one fix to the next, ask: **"If git reset --hard happened right now, would I lose what I just fixed?"**
- YES → COMMIT FIRST
- NO → Proceed

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L055** | The deepest root is "commit as batch vs commit as checkpoint" — fixing the mental model fixes the category |
| **L063** | Atomic commit-per-fix is the structural property that eliminates the entire category of "lost debugging work" |
| **L029** | "I'll commit later" IS a temporary solution — the permanent solution is commit now |
| **Git Protocol** | The git protocol already says "COMMIT WORK IMMEDIATELY" — L092 makes this explicit for interactive debugging sessions where no orchestrator enforces checkpoints |

### DO / DON'T

**DO:**
- Commit after EVERY verified fix, no matter how small
- Use descriptive messages: `fix: prop:ui_component → prop:component in vite-plugin seed`
- Stage specific files, not `git add -A`

**DON'T:**
- Accumulate uncommitted fixes across a session
- Say "I'll commit everything at the end"
- Skip commits during interactive debugging because "the orchestrator will handle it"
- Assume the working tree is safe — any git operation can destroy it

------


## L093: Exhaustive System Inventory Before Proposing Any Addition

**Category:** Process / Investigation
**Priority:** CRITICAL
**Date Added:** 2026-03-13

### The Problem

AI proposes new functions, handlers, routes, or capabilities without knowing what already exists. When pushed, it "discovers" existing capabilities that were always there. Each push reveals more. The AI drip-feeds discoveries instead of mapping the system upfront.

**Incident:** AI proposed `create_simulation()` and `run_simulation()` as new daemon dispatch kinds. When pushed, "discovered" `workflow_trigger` and `execute_action` already exist. When pushed again, "discovered" `embodiment` streaming kind. Each round revealed 2-3 more existing capabilities the AI hadn't bothered to find. The user had to ask: "what else are you covering up that is actually already there?"

### The Root Cause (L055)

```
1. WHY does the AI propose unnecessary new code?
   → It doesn't know what already exists.

2. WHY doesn't it know what already exists?
   → It searched for the specific thing it wanted, not for everything that's there.

3. WHY did it search narrowly?
   → L049 says "grep before claiming X doesn't exist" — but L049 is about ONE thing.
     The AI grepped for "simulation" and didn't find it. Correct. But it never asked
     "what DOES this system already support?"

4. WHY didn't it ask that?
   → No rule requires mapping the full system before proposing additions.

5. DEEPEST ROOT: The AI's investigation model is "check if my idea exists" instead of
   "understand what exists, THEN determine what's missing." Narrow search produces
   narrow understanding. Narrow understanding produces redundant proposals.
```

### The Rule

**BEFORE proposing ANY new function, handler, route, kind, capability, or code addition to an existing system:**

1. **MAP EVERYTHING.** Do an exhaustive inventory of the target system's existing capabilities. Not "search for the thing I want" — list EVERY kind, route, handler, match arm, function, and entry point. With file paths and line numbers.
2. **PRESENT THE INVENTORY.** Show the complete list. Let the human see what's there.
3. **THEN — and only then — identify the gap.** The gap is what the inventory DOESN'T have. If the inventory reveals that existing generic mechanisms can handle the use case, the answer is "no new code needed."

### The Distinction from L049

**L049:** "Grep before claiming X doesn't exist." → Prevents false negative claims about ONE thing.
**L093:** "Map EVERYTHING before proposing anything new." → Prevents proposing additions to a system you haven't fully understood.

L049 is a point check. L093 is a full scan. L049 says "don't claim the door doesn't exist without looking." L093 says "before you propose building a new door, walk through the entire house and count every door that's already there."

### The Test

Before any proposal to add code to an existing system, ask:

**"Can I list every existing capability of this system from memory right now?"**

- YES → Proceed with the proposal (you understand what's there).
- NO → Do the inventory FIRST. Then revisit whether the proposal is even needed.

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L049** | L049 is a point check ("does X exist?"). L093 is the full scan ("what ALL exists?"). L093 subsumes L049 — if you've mapped everything, you already know whether X exists. |
| **L090** | L090 says "handler never enumerates what it handles." L093 prevents the violation: if you know the system already has generic dispatch, you won't propose specific handlers. |
| **L069** | L093 prevents reinventing primitives that already exist. The inventory reveals existing primitives before you accidentally rebuild them. |
| **L055** | The deepest root of "proposing redundant code" is "not understanding what code already exists." L093 fixes the root. |

### DO / DON'T

**DO:**
- Map the ENTIRE target system before proposing any addition — every handler, route, kind, match arm, entry point
- Present the full inventory to the human before any proposal
- After the inventory, ask "can existing mechanisms handle this?" before proposing new ones
- Include file paths and line numbers in every inventory entry

**DON'T:**
- Search only for the specific thing you want to add ("does simulation exist?") — search for EVERYTHING
- Propose new functions/handlers without being able to list all existing ones from memory
- Drip-feed discoveries — if you found 3 capabilities, assume there are 10 more you haven't found yet and keep looking
- Say "I checked and it doesn't exist" when you only grepped for one keyword instead of inventorying the system

---

## L094: The Plan Survives Contact With Reality — You Don't Get to Abandon It

**Date:** 2026-03-15
**Severity:** CRITICAL — causes architecture spirals and massive rework
**Trigger:** Multi-agent or complex implementation encountering first unfamiliar problem

### The Problem

During implementation, the AI hits an unfamiliar gap or unexpected complexity. The default response: invent a shortcut, stub, "fastest path," or alternative approach. This short-circuits the approved plan without consulting it — treating the plan as a suggestion rather than a specification.

**The pattern (happens every time):**
1. AI reads plan, understands architecture
2. AI starts implementing
3. AI hits first obstacle (missing piece, complex config, unfamiliar territory)
4. AI says "for the fastest path" or "a simpler approach" or "let me take a step back" and proposes something NOT in the plan
5. User catches the L029 violation and asks "what does the plan say about this?"
6. Plan has the answer

### L055 Chain

1. **AI proposes shortcut** → AI invented a faster path than the plan
2. **Why shortcut?** → AI hit an unfamiliar gap
3. **Why unknown gap?** → AI didn't re-read the plan when the first obstacle appeared
4. **Why didn't re-read?** → AI assumed the obstacle wasn't in the plan
5. **Deepest root:** AI treats the plan as a suggestion (flexible, advisory) rather than a specification (fixed, authoritative). When implementation gets hard, AI defaults to improvisation instead of re-consulting the source of truth.

### L063 Structural Property

"The plan is the spec, obstacles are implementation details" makes plan abandonment structurally impossible. Every gap is answered by re-reading, not by redesigning. The plan was researched (L078), audited, and approved BEFORE implementation began. One obstacle does not invalidate months of work.

### The Rule

**WHEN YOU HIT AN OBSTACLE DURING IMPLEMENTATION:**

1. **First action:** Re-read the plan file for the relevant section (use grep if needed: `grep -n "obstacle_name"`)
2. **If plan covers it:** Follow the plan exactly
3. **If plan does NOT cover it:** Say so explicitly: "The plan doesn't cover X — here's what I think, but let me confirm with you before deviating"
4. **NEVER:** Silently invent shortcuts with "fastest path", "simpler approach", "let me take a step back", or "more pragmatic" language

### The Test

Before proposing ANY deviation from the plan, ask:

**"Does the plan address this obstacle?"**

- YES → Follow the plan exactly as written
- NO (after thorough search) → Say "Plan gap at X:" and ask for confirmation before deviating
- MAYBE → Re-read the relevant sections until YES or NO

### Incidents

**2026-03-15:**
- (a) AI proposed "seed a stub component" instead of implementing output harvesting per plan §8
- (b) AI invented `cas_wire` wrapper instead of using plan's flat wire format
- (c) AI proposed base64 bytes in job_spec instead of CAS hashes per plan §8
- (d) AI spiraled on esbuild flags (Society data) instead of putting them in migration payload per plan

Each time the plan had the answer; the AI just didn't re-read it when the obstacle appeared.

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L055** | The deepest root is "treat plan as suggestion vs specification" — fixing this mental model fixes the category (L063) |
| **L063** | "Plan is the spec" is the structural property that eliminates the entire category of "deviating when obstacles appear" |
| **L029** | Shortcuts ARE temporary solutions — the permanent solution is follow the plan |
| **L048** | Always design the 1000x solution — the plan already did that; trust it |

### DO / DON'T

**DO:**
- Re-read the plan when you hit an obstacle
- Search the plan file for mentions of the obstacle (grep the plan, not just the codebase)
- Follow the plan exactly, even if it seems more complex than your shortcut
- If the plan genuinely doesn't cover the obstacle, say so and ask for confirmation before deviating

**DON'T:**
- Propose "fastest path" when the plan's path exists — you just haven't read far enough
- Invent intermediate structures that aren't in the plan (wrappers, translation layers, adapters)
- Spiral on tool-specific configuration as if it's an architecture problem — the plan already solved it
- Silently deviate and hope nobody notices — say it explicitly if you think the plan is wrong

---

## L095: Verify Every Level of Your L055 Chain — Assume The Mechanism Exists Until Grep Proves Otherwise

**Date:** 2026-03-15
**Severity:** CRITICAL — false premises waste 100s of hours
**Trigger:** Any L055 causal chain that claims "X doesn't exist" at any level

### The Problem

When building an L055 causal chain to find the deepest root, the AI assumes gaps exist and builds architecture on those assumptions. This produces catastrophically wrong L055 chains where the "deepest root" is actually a false premise — not a Physics constraint at all, just an unexplored corner of the codebase.

**The pattern (happens every time):**

1. AI builds L055 chain
2. At level 3: "stdout doesn't flow to subsequent steps" (unverified claim)
3. Levels 4-6 build on this premise: architecture change needed, new event system, different storage, etc.
4. User says "go check the codebase"
5. AI discovers RunnerOutcome already captures stdout, flow mechanisms exist, 11-line fix
6. All 4 architecture levels were wrong because level 3 was a false premise

### L055 Chain (Meta)

1. **Wrong architecture designed** → L055 chain built on false premise
2. **Why false premise?** → Level 3 claimed "mechanism doesn't exist" without verification
3. **Why no verification?** → AI assumed verification wasn't needed at intermediate levels
4. **Why assume?** → AI treats "what's claimed" as "what's true" instead of "what's assumed"
5. **Deepest root:** L055 methodology itself is incomplete — it requires verification at EVERY level, not just the final claim

### The Rule

**At EVERY level of an L055 chain, BEFORE writing the next level:**

1. **If the current level claims a mechanism doesn't exist:** Run `grep -rn "mechanism_name"` in the codebase
2. **If the mechanism EXISTS:** Your chain stops there. The remaining levels are invalid.
3. **If the mechanism does NOT exist (grep finds nothing):** Proceed to the next "why?"

**L049 says "grep before claiming X doesn't exist."**
**L095 says "grep at EVERY LEVEL, not just at the final claim."**

An L055 chain built on unverified premises is worse than no chain at all — it confidently points you at the wrong root and produces architecture that doesn't solve the real problem.

### The Test

Before claiming a mechanism doesn't exist in an L055 chain:

**"Does `grep -rn 'mechanism_name'` find anything?"**

- YES (grep returns matches) → Mechanism exists. Stop the chain and investigate the existing implementation. Your root is shallower.
- NO (grep returns nothing) → Mechanism truly doesn't exist. Safe to proceed to the next "why?"

### Incidents

**2026-03-15 (all same session):**

| Claim | Verified? | Reality | Fix Scope |
|-------|-----------|---------|-----------|
| "stdout_text isn't in result JSON" | NO (untested) | Lines 2492-2507 already inline stdout when ≤64KB UTF-8 | Changed data format, not architecture |
| "compute.process is a dead-end" | NO (untested) | RunnerOutcome already captures stdout + context | Read existing code, not architecture change |
| "stdout doesn't flow to subsequent steps" | NO (untested) | StepOutput already carries it, record_step_output already puts it in context | 11 lines, not architecture |
| "EmbodimentCallResult doesn't flow stdout" | NO (untested) | EmbodimentCallResult.output exists and is structured | Read existing types, not new types |

All four claims were unverified at the time. When verified, actual gaps shrunk from "architectural redesign" to "5-11 line fixes."

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L049** | L049: "grep before claiming X doesn't exist" (point check). L095: "grep at EVERY level of your chain" (exhaustive verification). L095 is L049 applied systematically to L055 methodology. |
| **L055** | L055 methodology assumes claims at intermediate levels are true. L095 adds verification as a requirement. The deepest root means NOTHING if the chain to it is built on false premises. |
| **L093** | L093: "map everything before proposing anything new." L095: "verify mechanism existence before building architecture on its absence." Both prevent building on false premises. |
| **L068** | "Read the codebase before writing task files." L095: "read the codebase when building L055 chains too." Both prevent proposing solutions to non-problems. |

### DO / DON'T

**DO:**
- At each level of an L055 chain that claims a mechanism doesn't exist, run `grep -rn "mechanism_name"` BEFORE proceeding to the next "why?"
- If grep finds the mechanism, stop the chain there — the actual root is shallower than you thought
- Document the grep result in the chain: "Checked: RunnerOutcome.stdout exists in line 1234 — mechanism IS present"
- Investigate existing implementations before designing new architecture

**DON'T:**
- Build levels 4-6 of an L055 chain on an unverified claim at level 3
- Assume "I haven't heard of this mechanism" = "it doesn't exist" — the codebase is large
- Design architecture to solve a problem that might already have a solution — verify first
- Claim "there's no way to X" without grepping the codebase for "X" or related keywords

---

## L096: Zero Coupling Is the Only Destination — API Shape Is Defined by the Layer's Own Invariants

**Category:** Architecture
**Priority:** CRITICAL

### The Principle

The destination for every layer is **zero coupling** to every other layer's domain vocabulary. No coupling level is "acceptable" or "correct" — coupling is either (a) eliminated, or (b) queued for elimination, with near-decoupled layers being the immediate target.

"The adapter surface has coupling, that's fine" = mislabeling technical debt as architecture. The adapter surface is a waypoint. It exists to be eliminated, not maintained.

### Three Coupling Types (in order of subtlety)

| Type | What It Is | How to Detect | Enforcement |
|------|-----------|---------------|-------------|
| **Type coupling** | Layer imports domain types | `[dependencies]` in Cargo.toml lists domain crates | Compiler — remove domain dep, it breaks |
| **Shape coupling** | Layer's API was designed by asking "what does my consumer need?" instead of "what does THIS layer need to exist?" | Cross-domain test (see below) — some methods don't apply to other domains | Design review, P04 audit check |
| **Semantic coupling** | Layer's naming or lifecycle presupposes what sits above it — no imports needed | Read the layer's method names aloud; do they imply knowledge of a specific domain? | Architecture review |

Shape coupling is the most common AI mistake. It feels like good abstraction (using `&dyn TableResource` instead of a concrete type) but the CONCEPT came from imagining a consumer's needs, not from the layer's own invariants.

### The API Shape Test (Cross-Domain Test)

**"Could an engineer from a completely unrelated domain — video game saves, medical records, logistics — use THIS layer's ENTIRE API, with every method making sense for their use case?"**

- YES to every method → Physics layer with no shape coupling. ✓
- NO to any method → that method's shape was designed for a specific consumer. Redesign.

**Architect examples:**

| API | Cross-domain test | Status |
|-----|-------------------|--------|
| `io-kernel::DataBackend::execute(sql: &str, params: &[SqlValue]) → Vec<Row>` | A game save system needs SQL execution. ✓ | ACHIEVED |
| `io-kernel::DataBackend::query(sql: &str, params: &[SqlValue]) → Vec<Row>` | A logistics system needs SQL queries. ✓ | ACHIEVED |
| `composition-engine::Kernel::process_event(node_id, event) → WriteSet` | A game engine needs event processing. ✓ | ACHIEVED |
| `data::DataBackend::table_create(ctx, resource: &dyn TableResource, data: &DataMap)` | A game save system has no concept of "TableResource." ✗ | SHAPE COUPLED |
| `data::DataBackend::journal_append(ctx, resource: &dyn JournalResource, patch, ...)` | Medical records don't have "JournalResource." ✗ | SHAPE COUPLED |

`data::DataBackend::table_create` feels abstracted because `TableResource` is a trait. But the concept of "table" was designed by imagining EEAF's data model — not by asking what a storage layer needs. That's shape coupling regardless of how the type is defined.

### The Correct Fix for Shape Coupling

Move domain semantics OUT of the layer's API signatures and INTO the consuming layer as free functions that call the generic layer.

**Before (shape coupling — domain concept in backend contract):**
```rust
// data/src/services/backend.rs
pub trait DataBackend {
    fn table_create(&self, ctx: &RequestContext, resource: &dyn TableResource,
                    data: &DataMap, txn: Option<&TransactionId>) -> BoxFuture<Result<String>>;
    fn journal_append(&self, ctx: &RequestContext, resource: &dyn JournalResource,
                      record_id: &str, patch: &JournalPatch, ...) -> BoxFuture<Result<String>>;
}
```

**After (shape decoupled — domain semantics in domain layer, backend stays pure):**
```rust
// io-kernel/src/data_backend.rs (or a shared primitive crate)
pub trait DataBackend {
    fn execute(&self, sql: &str, params: &[SqlValue]) -> BoxFuture<Result<()>>;
    fn query(&self, sql: &str, params: &[SqlValue]) -> BoxFuture<Result<Vec<Row>>>;
    fn transaction<F, T>(&self, f: F) -> BoxFuture<Result<T>>;
}

// data/src/services/table.rs — domain semantics as FREE FUNCTIONS
pub async fn create_table(
    backend: &dyn DataBackend,
    ctx: &RequestContext,
    table: &TableResource,
    data: &DataMap,
) -> Result<String> {
    // constructs SQL using table.table_name(), workspace_id, etc.
    // backend.execute(sql, params).await
}

pub async fn append_journal(
    backend: &dyn DataBackend,
    ctx: &RequestContext,
    journal: &JournalResource,
    patch: &JournalPatch,
) -> Result<String> {
    // constructs SQL using journal metadata
    // backend.execute(sql, params).await
}
```

The backend is pure. Domain semantics are in the domain layer. The direction of coupling is correct (domain layer depends on generic backend, not the reverse).

### The Ratchet

**Coupling can only decrease for layers that have already achieved low coupling.** Any change that increases the coupling percentage for a near-decoupled layer is a regression — treated identically to reintroducing a known bug.

Achieved zero on type coupling → stays at zero. Compiler enforces this via `[dependencies]`.
Achieved zero on shape coupling → stays at zero. P04 audit check enforces this.
Working toward zero on semantic coupling → every task touching the layer includes coupling status in acceptance criteria.

### The Adapter Surface as Waypoint

When coupling MUST temporarily exist (e.g., `composition-engine-wasm/src/lib.rs` transforms EEAF recipes to SceneNodes), it belongs at ONE surface — named, documented, owned. But:

- **The surface is named as debt, not architecture.** Its doc comment says "transforms domain data to Physics" — not "this is where domain logic lives."
- **The surface exists to be eliminated.** The long-term trajectory removes it.
- **Any PR that adds a SECOND surface has created an architecture regression.** Two surfaces = coupling spreading back out.

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **Physics vs Society** | L096 is Physics vs Society taken to its logical completion: not just "no Society in Physics code" but "the SHAPE of Physics code must have no Society influence." |
| **L063** | Structural elimination of coupling categories. L096 identifies shape coupling as a category; L063 asks what structural property makes it impossible. Answer: `[dependencies]` enforcement + free-function pattern. |
| **L088** | L088 is about where capabilities live (recursive CSSOT). L096 is about how those layers' APIs are shaped. Both are needed for true decoupling. |
| **L029** | "Adapter surface coupling is fine" = L029 violation. It IS a temporary solution; it just doesn't use the words "for now." |

### DO / DON'T

**DO:**
- When designing any layer's API, ask FIRST: "what does THIS layer need to exist as its own independent thing?" — not "what does my consumer need?"
- Apply the cross-domain test to every method in a Physics/generic layer's trait
- Move domain concepts OUT of generic layer signatures and INTO domain-layer free functions that call the generic layer
- Include coupling status in acceptance criteria for any task touching a near-decoupled layer
- Treat the adapter surface as named debt: document WHAT transforms happen there and WHY it's temporary

**DON'T:**
- Mistake trait abstraction for decoupling — `&dyn TableResource` is still shape coupling if the concept "table" came from imagining a consumer
- Accept "the adapter surface has coupling, that's fine" — it's not fine, it's queued for elimination
- Design a generic layer's methods by imagining what EEAF (or any domain) will query for
- Call 5% coupling a "baseline" — call it "5% away from correct"
- Add a second coupling surface to a system that had one — two surfaces = coupling is spreading

---

---

## L097: False Exclusivity Is the Most Expensive Accepted Assumption — Challenge Every "A or B, Not Both"

**Added:** 2026-03-24
**Trigger:** Envelope isolation research showed 7 alternatives, each with superpowers actors "trade away." User recognized this as the same pattern that produced the EEAF n-relationship hypergraph metagraph data model — challenging "you can't have both" assumptions that turned out to be Society, not Physics.

### The Core Principle

When told "you can have A or B, not both" — challenge the constraint. Ask: **is the mutual exclusivity Physics (mathematical impossibility) or Society (nobody tried combining them)?**

Most "you can't have both" claims are Society — conventions calcified into assumed laws because no one questioned them. The entire field accepts the tradeoff, builds around it, writes papers about it, and the tradeoff becomes "obvious" through sheer repetition. But repetition is not proof of Physics impossibility.

### The Protocol

1. **Identify each alternative's superpower** — the thing it does better than all others
2. **Identify the claimed tradeoff** — what each alternative supposedly "gives up" to get its superpower
3. **For each tradeoff, ask: is this Physics-level incompatible (provably impossible to combine) or Society-level exclusive (just never been combined)?**
4. **For every Society-level tradeoff:** design the architecture that gets BOTH superpowers simultaneously
5. **The result transcends the known design space** — not by choosing the "least bad" option, but by combining superpowers everyone assumed were mutually exclusive

### The Two Proofs

**Proof 1 — EEAF Data Model:**
- "You can have relational OR hypergraph." → Got both.
- "You can't have hypergraph AND metagraph." → Got both.
- Result: n-relationship hypergraph metagraph — first of its kind in the world — because the "exclusivity" was convention, not math.
- The AI said it was impossible. The user solved it anyway. The impossibility was the AI pattern-matching on what had been done before, not on what was structurally possible.

**Proof 2 — Envelope Isolation:**
- 7 alternatives researched: trait objects (sub-µs latency), WASI capabilities (compile-time isolation), dataflow/streams (exactly-once semantics, stateless pipelines), event log + CQRS (audit trail, schema evolution), lock-free structures (<100ns latency), monolithic traits + RPC (trivial DX), embedded database (ACID, transparent SQL).
- Each has a superpower that actors supposedly "trade away."
- The 1000x question isn't "which tradeoff do we accept?" — it's "which of these tradeoffs are actually Physics-level incompatible, and which are just architectural laziness?"

### The L055 Root

Why do engineers accept false exclusivity?
1. They research alternatives as a **SELECTION problem** (pick one) instead of a **COMBINATION problem** (take the best of each)
2. The framing "A vs B" presupposes mutual exclusivity
3. The industry normalizes tradeoffs through repetition ("everyone accepts this tradeoff")
4. **Deepest root: the question "which option?" is itself the wrong question. The right question is "what superpowers exist across ALL options, and which combinations are actually impossible?"**

### How to Apply

When you encounter an L078 research result that presents N alternatives with a comparison table:

- **DO NOT** pick the "best fit" from the table
- **DO** extract the superpower column — one entry per alternative
- **DO** ask for each: "Why can't we have this AND our current choice?"
- **DO** classify each answer as Physics or Society
- **DO** design the architecture that combines all Society-compatible superpowers

The mark of a truly 1000x architecture: it doesn't appear in any comparison table because it combines properties that every comparison table treats as mutually exclusive rows.

### The Evaporating Cloud — The Formal Mechanism

This is Goldratt's named technique from *Theory of Constraints*. It is the precise formal mechanism behind L097 — the protocol for tracing ANY apparent conflict to its underlying assumption and dissolving it.

"Evaporating cloud" is named for what happens to the conflict: it felt solid, like a wall. Expose the assumption beneath it and it dissolves. The wall was never real. It was a cloud made of an unquestioned belief.

**The 5-step protocol:**

1. **State the objective** — what you're ultimately trying to achieve
2. **Name the two requirements** — what both sides of the conflict need to satisfy the objective
3. **Name the two prerequisites** — what each requirement seems to demand (this is where the conflict surfaces)
4. **Surface the underlying assumption** — the belief that makes the two prerequisites appear incompatible
5. **Test the assumption — Physics or Society?**
   - Physics: mathematically impossible to violate. The conflict is structural and real.
   - Society: nobody questioned this assumption. The conflict is convention hardened into assumed law.
   - If Society → inject a contradiction into the assumption and design the architecture that satisfies both requirements without it.

**Worked example (from Architect, 2026):**

| Step | Content |
|------|---------|
| Objective | Protocol logic that is sandboxed AND has zero-latency performance |
| Requirement A | Sandboxing — untrusted extensions must be capability-restricted |
| Requirement B | Performance — no boundary overhead in the critical path |
| Prerequisite A demands | A call boundary (IPC, process isolation, WebSocket hop) |
| Prerequisite B demands | Same-memory-space execution (no boundary) |
| Apparent conflict | A requires a boundary. B requires no boundary. Pick one. |
| Underlying assumption | **"Sandboxing is only achievable WITH a call boundary"** |
| Physics or Society? | **Society.** Sandboxing = capability restriction. A call boundary is ONE mechanism — not the only one. WASM VM isolation + import table + linear memory = sandboxed. No IPC boundary required. |
| Result | Both requirements survive. "How do we make cross-boundary calls faster?" was the wrong question entirely. The 1000x question: **"What if the boundary doesn't need to exist at all?"** |

**The Kuhn connection:**

Thomas Kuhn called this a paradigm shift in *The Structure of Scientific Revolutions*. Normal science (10x thinking) optimizes WITHIN the paradigm's assumptions. Everyone optimizing cross-boundary call latency is doing normal science. A paradigm shift doesn't answer the question better — it reveals the question was wrong.

The evaporating cloud is the formal technique for executing paradigm shifts. The shift isn't "which option is best?" — it's "why does this have to be a choice?"

**Why the assumption is almost always Society:**

The industry codifies tradeoffs through repetition. A tradeoff that every team accepts becomes "obvious" — written into textbooks, comparison tables, RFCs, architecture guides. Nobody questions it because "it's just how things work." But repetition is not proof of Physics impossibility. Repetition is proof of convention. The evaporating cloud reveals that what looked like a wall was a cloud all along.

**The L055 chain for any false conflict:**
1. Two requirements appear to conflict
2. Why? Each seems to demand an incompatible prerequisite
3. Why incompatible? An underlying assumption connects them
4. Is that assumption Physics or Society?
5. **Deepest root: almost always Society — an unquestioned belief calcified into assumed law by repetition, not math**

**Relation to L099:**

The evaporating cloud is the formal mechanism for finding the right question that L099 describes. L099 says "the right question eliminates work." The evaporating cloud tells you WHERE the right question lives: underneath the assumption generating the apparent conflict. Every piece of work generated by a false conflict disappears the moment the assumption evaporates.

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L069** | L069 finds the generative primitive within a domain. L097 finds the generative primitive ACROSS domains that everyone assumed were separate. L069 says "these N features are configurations of one primitive." L097 says "these N alternatives are configurations of one architecture that nobody built because they assumed the alternatives were mutually exclusive." |
| **L078** | L078 researches the industry floor. L097 says the industry floor ITSELF contains false assumptions about what's combinable. L078 without L097 produces the best known option. L078 WITH L097 produces options that don't exist yet. |
| **L080** | L080 uses constraints as generators to collapse the solution space. L097 EXPANDS the solution space first by removing false constraints, THEN L080 collapses it. Without L097, L080 operates in a falsely constrained space. |
| **L055** | L055 traces to the deepest root. L097 says: one of the most common false roots is "these are mutually exclusive" — verify the exclusivity claim before accepting it as bedrock. |
| **Physics vs Society** | L097 IS Physics vs Society applied to architectural tradeoffs. Most "you can't have both" claims are Society wearing Physics clothing. |

### DO / DON'T

**DO:**
- When presented with a comparison table of alternatives, extract each alternative's unique superpower before choosing
- For each claimed tradeoff, demand proof of Physics-level impossibility — "nobody has done it" is not proof
- Design architectures that combine superpowers across alternatives when the exclusivity is Society
- Treat "you can't have both" as a hypothesis to be tested, not a fact to be accepted
- Remember: the AI told you EEAF couldn't be a hypergraph AND a metagraph. You proved it wrong. Apply that same energy to every "impossible" claim.

**DON'T:**
- Accept "A or B, not both" without challenging whether the exclusivity is Physics or Society
- Treat comparison tables as selection menus — they are superpower inventories to combine from
- Assume the industry's accepted tradeoffs are Physics — most are Society that nobody questioned
- Pick the "least bad" option when the correct answer is combining superpowers from multiple options
- Let an AI tell you something is impossible just because it hasn't been done — pattern-matching on history is not proof of impossibility

---

## L098: Domain Boundaries Are Translation Boundaries — Each Module Serves Callers in Their Language

**Category:** Architecture / Module Boundaries
**Priority:** CRITICAL

### The Problem

AI agents repeatedly move internal translation/assembly logic from a data-owning module to a consumer module, reasoning: "the consumer knows what shape it wants, so the consumer should assemble it." This confuses two distinct responsibilities:

1. **What shape the consumer wants** — this IS the consumer's domain
2. **How to build that shape from internal data** — this is the data owner's domain

When assembly logic moves to the consumer, the consumer now depends on the data owner's internal representation: storage schemas, naming conventions, column formats, prefix rules. The consumer becomes tightly coupled to internals it should never see.

### The Solution

Each module owns its domain and translates at its boundary. When module B needs something from module A:
- Module A does ALL the work to translate its internal representation into B's domain language
- A's internals (schemas, naming conventions, storage format, assembly logic) NEVER cross the boundary
- B receives finished domain objects in B's own language

The restaurant analogy: the kitchen serves plated meals, not raw ingredients. Callers order from the menu in their own language — they never need to know the recipe, the prep technique, or how the pantry is organized.

### The Rule

**The boundary test:** "Does module B need to know HOW module A stores/organizes its data internally to get what it needs?" YES → boundary violation. NO → correct.

**The distinction:** "I want an ActionDefinition" = consumer's domain (WHAT). "Take attribute_fact rows with prop:action:* prefix, strip prefix, pivot to flat JSON, build struct" = data owner's domain (HOW). WHAT stays with consumer. HOW stays with data owner.

### L055 Chain

1. Consumer crate breaks when data crate changes internals
2. Why? Consumer contains data crate's assembly/translation logic
3. Why? Assembly was moved to consumer "because it's consumer's domain knowledge"
4. Why? Confused "what shape consumer wants" with "how to build that shape from internal data"
5. **Deepest root:** Two distinct responsibilities (desired shape vs assembly from internals) were conflated

### Reference Implementation

**WRONG (L098 violation):**
```
Workflow store sends: {"operation": "project", "entity_id": "action:123"}
Workflow receives: {"is_active": true, "label": "My Action", "step_ids": [...]}
Workflow assembles: ActionDefinition from flat properties using moved assembly logic
```
Workflow now knows: EEAF property schemas, entity_id conventions, flat property format.

**CORRECT:**
```
Workflow store sends: {"operation": "get_assembled_action", "action_id": "action:123"}
Workflow receives: ActionDefinition { is_active: true, label: "My Action", steps: [...] }
```
Workflow knows: nothing about EEAF. Sends domain request, gets domain object.

### Incident (2026-03-27)

Plan E.2/E.3 for generic-projector-host-purification moved EEAF assembly logic from eeaf-data into the workflow crate: property_prefix fields, flat property pivoting, entity_type IDs, action_assembler.rs. Workflow stores previously sent `"get_assembled_action"` and received finished ActionDefinitions — zero EEAF knowledge. The plan would have contaminated a clean crate.

### Relation to Other Rules

| Rule | Relation |
|------|---------|
| **L096** | L096: API defined by own invariants. L098: AND the module does all translation — consumers never touch internals. |
| **L088** | Translation logic's bedrock is the data owner — it's the only module that knows internal format. |
| **Physics vs Society** | Internal representation details are the module's internal Physics. Exposing to consumers = Society vocabulary leak. |

### DO / DON'T

**DO:**
- Keep assembly/translation logic in the module that owns the internal data format
- Serve callers finished domain objects in the caller's language
- Distinguish WHAT (consumer's domain) from HOW (data owner's domain)

**DON'T:**
- Move assembly logic to consumers because "the consumer knows what shape it wants"
- Push internal naming conventions into API payloads
- Design "generic" APIs that are actually internal-format-shaped
- Confuse "domain knowledge about desired shape" with "domain knowledge about internal storage"

---

## L099: The Right Question Eliminates Work — Everything Else Creates It

**Category:** Universal First Principle (applies to programming, tennis, products, any domain)
**Priority:** TIER 1 — GENERATIVE PRIMITIVE
**Date:** 2026-03-27

### The Problem

AI will never question its own output. Whether the output breaks or works beautifully, both paths lead to more work:

- **Breaking path:** AI builds → breaks → AI fixes → breaks elsewhere → fix again → infinite loop
- **Working path:** AI builds → it works great → you add features → add more → add more → endlessly building on a foundation that works but isn't the deepest answer

Both are infinite work loops. The market observes "AI gives people more work, not less" — correct observation, wrong diagnosis. The work isn't because AI is bad. The work is because AI is EFFICIENT — it finds the most efficient answer RIGHT NOW, which is never the deepest answer.

### The Root Cause (L055)

Why does AI create infinite work?
→ AI optimizes for efficiency (systems first principle: be as effective and efficient as possible)
→ Questioning its own output is MORE work, which violates its efficiency directive
→ Therefore AI structurally will not attack the existence of what it just built
→ **Deepest root:** The system being maximally efficient means it will never do the ONE thing that eliminates future work — question whether the thing should exist.

### The Solution

One question collapses all future work: **"Should this thing exist at all? What deeper primitive would make this entire category of work unnecessary?"**

This is the human's irreplaceable contribution. Not knowing things. Not being smarter than AI. Asking the question AI structurally cannot ask itself.

### The Technique: How to Find the Right Question (Evaporating Cloud)

"Ask the right question" is easy to say and structurally impossible to do without a technique. Here is the technique.

**Goldratt's Evaporating Cloud** (*Theory of Constraints*) is the formal mechanism for finding the collapsing question. Most of the time, the right question is hiding beneath an apparent conflict — a situation where the problem seems to require a choice between A and B. The evaporating cloud dissolves the conflict by tracing it to its underlying assumption.

**The protocol:**
1. Identify what apparent conflict or forced choice makes the current design seem necessary
2. Name the underlying assumption that creates the conflict — the belief that makes A and B appear mutually exclusive
3. Test the assumption: Physics (mathematically impossible to violate) or Society (convention nobody questioned)?
4. If Society → the right question appears automatically: **"What if the assumption isn't true?"**

That question IS the collapsing question. Not "how do I improve this?" — "what was the assumption that made this seem necessary at all?"

**This is what Kuhn called a paradigm shift** (*The Structure of Scientific Revolutions*). Normal science (10x thinking) optimizes WITHIN the paradigm's assumptions. It treats the assumptions as given and makes things faster/cheaper/smaller within them. A paradigm shift doesn't answer the question better. It reveals the question was wrong.

The 10x engineer asks: "how do we make cross-boundary calls faster?"
The 1000x question: "does the boundary need to exist at all?"

One question is inside the paradigm. The other dissolves it.

**Worked example (2026, Architect):**
- You're told: "sandboxing OR zero-latency performance — pick one."
- That framing IS the paradigm. Optimizing either side of it is 10x thinking.
- Trace to the assumption: "sandboxing requires a call boundary"
- Test: Physics or Society? → Society. WASM achieves sandboxing via capability grants + VM isolation, no IPC boundary needed.
- The 1000x question: "What if the protocol logic runs in the same memory space as the socket, but is STILL sandboxed, STILL runtime-loadable, STILL user-extensible?"
- Both requirements survive. "How do we make cross-boundary calls faster?" was the wrong question entirely.

**Why L099 needs this technique:**

L099 tells you THAT the right question eliminates work. The evaporating cloud tells you HOW to find it. Without the technique, "ask the right question" is an aspiration. With it, it's a protocol that can be executed mechanically:

1. What apparent conflict is making the current design seem necessary?
2. What assumption creates that conflict?
3. Is the assumption Physics or Society?
4. If Society: the right question is "what if the assumption isn't true?"

**Relation to L097:**

L097 applies the evaporating cloud to design alternatives — "A or B, not both." L099 applies it to existence — "should this thing exist at all?" Same mechanism, different trigger:
- L097 fires when comparing options: the false dilemma is "which design?"
- L099 fires when building on existing work: the false dilemma is "how do I improve this?"

Both dissolve the same way: trace to the assumption, test Physics vs Society, challenge it. The evaporating cloud is the meta-technique that generates both L097 and L099 as instances.

### Universal Proof (Not Programming-Specific)

**Tennis:**
Coaches teach 14 footwork patterns, 10+ shot variations, thousands of tactical combinations. One question — "what is the most effective (make them lose) yet most efficient (don't lose before them) way to do X?" — applied ruthlessly to technique, strategy, footwork, and training produces:
- Technique: the Federer forehand (most efficient swing mechanics)
- Strategy: serve+1 (70% of points won within 4 shots)
- Footwork: minimal steps (why Federer looks like he floats — he literally takes fewer steps)
- Training: attack the biggest bottleneck (most leverage, not most volume)

All emergent properties from ONE question. The coach never studied Federer's forehand. The constraint produced it independently. You don't have to be a great player to be a great coach. You don't even have to know what tennis is. You just have to ask the right question.

**Products:**
AI built a great workflow engine for Architect. It was so generic that, without designing for it, you could put an AI in the software that texted via iMessage. It WORKED. For 1.5 years, features were added on top. Then one question: "what if someone wants to swap the workflow engine out?" Within hours, the Envelope/Slot architecture emerged — fundamentally simpler, handles everything the workflow engine did plus everything it couldn't. 1.5 years of accumulated work collapsed into something better.

**Coding features:**
You want cmd+T in VSCode to allow multi-selecting items to copy paths. That's a feature. A deeper selection primitive would have given you that capability for free without anyone consciously wanting it or designing it. The feature is missing because nobody asked the right question about the selection primitive.

### The Generative Property

L099 is the meta-lesson that generates all the other Tier 1 lessons:
- L055 (trace deepest root) — the right question IS the deepest root investigation
- L063 (structural elimination) — the right question finds the structural property
- L069 (generative primitive) — the right question identifies the primitive
- L029 (no temporary solutions) — the right question prevents accepting AI's first (efficient, not optimal) answer
- L076 (build it now) — the right question identifies what to build NOW vs what AI deferred

The human's role: ask the question that triggers L055/L063/L069. AI will never ask it unprompted because asking it means more work, and AI's systems-level directive is to minimize work.

### The Test

"If I mass-deleted what AI just built and asked 'what is the deepest primitive that makes this entire category of work unnecessary?' — would the answer be simpler than what I have?"

- YES → you accepted AI's first output instead of finding the collapsing question
- NO → you found the deepest answer; the architecture is correct

### DO / DON'T

**DO:**
- Before accepting ANY output, ask "should this thing exist at all?"
- Before adding features, ask "what deeper primitive would give me all of this for free?"
- Apply the same question to every domain: tennis, coding, products, writing, anything
- Remember: AI is the talented player, you are the coach. The coach's job is the question, not the answer.

**DON'T:**
- Accept AI's first output without questioning the existence of the thing
- Build more features on top of a working system without asking if the system itself is the right foundation
- Treat "it works" as evidence the architecture is correct — working ≠ deepest answer
- Assume AI will self-correct — it structurally cannot because self-correction violates its efficiency principle

---

## L100: Correct Genericization SHRINKS the Codebase — Code Growth Is a Design Smell

**Date:** 2026-03-27
**Context:** Generic Projector + Host Purification plan audit — ~8,165 lines of Society code leave Physics layers while capability INCREASES.
**Category:** Architecture verification heuristic

### The Principle

When you correctly separate Physics from Society, the codebase SHRINKS while capability GROWS. This is the measurable signature of correct architecture. If a genericization refactor adds more code than it removes, the architecture is wrong — you didn't find the generative primitive, you added another layer of indirection.

### The Math

**Society code is O(variants).** Every hardcoded match arm, every per-type handler, every named operation is one unit of code per variant. 28 entity types = 28 match arms. 8 primitives = 8 enum variants + 8 match arms + 8 builder functions. 10 Society files in hosts/ = 4,165 lines that only exist because the host was treated as the "active" component.

**Physics code is O(1).** One generic handler dispatches ALL entity types. One Envelope dispatch handles ALL primitives. The host routes opaque envelopes — period. The O(1) code is SMALLER than any single O(variants) arm because it doesn't contain variant-specific logic.

**Therefore:** Replacing O(variants) with O(1) ALWAYS reduces total lines. If it doesn't, you didn't actually genericize — you added an adapter layer on top of the existing variants (O(variants) + O(adapter) > O(variants)).

### The Proof (Architect Platform)

| What | Lines Removed | Lines Added | Net |
|------|--------------|-------------|-----|
| 28 match arms → 2 generic handlers | ~1,400 bespoke SQL | ~200 generic handler | -1,200 |
| 10 Society files leave hosts/ | ~4,165 from hosts/ | ~0 (moved to slots, not new code) | -4,165 |
| 8 KernelPrimitive variants → Envelope dispatch | ~4,000 primitives/ folder | ~30 generic dispatch | -3,970 |
| ActionStore+WorkflowStore → DefinitionStore | ~200 two traits+impls | ~100 one trait+impl | -100 |
| **Total** | **~9,765** | **~330** | **~-9,435** |

The platform gains: arbitrary entity types, arbitrary primitives, arbitrary definition kinds, portable slots, blind host — ALL with ~9,400 fewer lines. Capability goes UP while code goes DOWN.

### The Design Smell Test

After planning any genericization refactor, estimate:

**Lines removed - Lines added = Net change**

| Net Change | What It Means |
|------------|---------------|
| Large negative (removed >> added) | Correct genericization. Society was eliminated from Physics. |
| Near zero | Suspicious. You may have moved code instead of eliminating it. Check: did variant-specific logic actually disappear, or did it relocate? |
| Positive (added > removed) | Wrong architecture. You added an abstraction layer without eliminating the underlying enumeration. The variants still exist somewhere — you just wrapped them. |

### The L055 Root

Why do bad refactors ADD code? → They add an abstraction layer (registry, adapter, factory) → The layer dispatches to the SAME variant-specific code → The variant code still exists → **Deepest root: the refactor treated the symptom (scattered match arms) instead of the cause (the system enumerates variants instead of dispatching on self-describing data).** True genericization means the variant-specific code DOESN'T EXIST anymore — not that it's behind an interface.

### Relation to Other Lessons

| Lesson | Relation |
|--------|---------|
| **L069** | L069 finds the generative primitive. L100 verifies you found it — if the primitive is truly generative, code shrinks. |
| **L090** | L090 says "handler never enumerates." L100 says "and if you did it right, the enumeration code is GONE, measurably." |
| **L063** | L063 solves categories. L100 measures success — category elimination means category code disappears. |
| **Physics vs Society** | Society code in Physics layers is the specific O(variants) code that shrinks when correctly genericized. |

### DO / DON'T

**DO:**
- Estimate lines removed vs added BEFORE starting any genericization refactor
- Treat net-positive refactors as a design smell — investigate before proceeding
- Use the shrinkage ratio as a quality metric: higher ratio = more correct genericization
- When presenting a plan, include the expected line count delta as proof of correct architecture

**DON'T:**
- Accept "it's more code but more maintainable" — correct genericization is BOTH less code AND more maintainable
- Confuse moving code (relocating Society from hosts/ to slots/) with eliminating code (replacing 28 arms with 1 generic handler) — both are valid but measure differently
- Add adapter/factory/registry layers without verifying that variant-specific code actually disappears
- Treat "the code is behind an interface now" as genericization — if the match arms still exist behind the interface, nothing was genericized

---

---

## L101: Deletion Without Replacement Implementation Is Half the Job

**Added:** 2026-03-28
**Trigger:** Plan deleted/subsumed components specifying only "replaced by Y" without Y's concrete implementation — executing would remove capabilities with nothing in their place.

### The Rule

**Every removal in a plan MUST be paired with the full implementation of its concrete replacement.** Saying "delete X" or "X is subsumed by Y" without specifying Y's implementation — SQL migrations, new slot configurations, new envelope handlers, whatever Y concretely IS in code — means the plan delivers a system with holes.

The deletion removes capability. Only the replacement restores it. A plan that does one without the other is structurally incomplete — not "phase 2 work," not "future enhancement," but a broken system that lost capability.

### The Test

**"After executing this plan, does every capability that existed before STILL exist (via the replacement)?"**

If NO for any capability → the plan is incomplete. Full stop.

For each deletion entry, verify:
1. **What capability does the deleted thing provide?** (Not what code it is — what does it DO?)
2. **Where is the replacement implementation specified?** (Not "replaced by Y" — the actual files, SQL, config)
3. **Is the replacement implementation at the same level of detail as a new feature?** (Line numbers, exact SQL, exact handler registrations)
4. **Does the replacement cover ALL capabilities of the deleted thing, not just the primary one?** (Secondary behaviors, error handling, edge cases)

### L055 Chain

1. System loses capability after plan execution
2. → Replacement was never implemented
3. → Plan said "subsumed by Y" but never specified Y's implementation
4. → AI treated "subsumed by" as self-executing — as if naming the pattern IS the implementation
5. → **Deepest root: AI confuses NAMING the replacement with IMPLEMENTING the replacement.** "X is replaced by Y" is an architectural statement. The implementation of Y is engineering work that must be specified with the same rigor as any new feature.

### The Pattern (Every Time)

1. Plan identifies component X as redundant / subsumed / replaceable
2. Plan says "X is replaced by pattern Y" or "X is subsumed into Y"
3. Plan specifies the deletion of X in detail (which files, which crates, which migrations to remove)
4. Plan does NOT specify the creation of Y in detail (no SQL, no handler registration, no slot config)
5. Agents execute the plan: X is deleted cleanly, Y doesn't exist
6. System now has a hole where X's capability used to be

### Intersections

| Rule | How It Connects |
|------|----------------|
| **L029** | "We'll add the replacement later" IS a temporary solution — the system is temporarily broken, missing a capability it previously had. Worse than a normal L029 because you actively REMOVED something working. |
| **L053** | A task file that says "delete crate X" without specifying the replacement implementation is not investigation-complete — agents will delete but not rebuild. The task appears complete (deletion succeeded!) but the system is broken. |
| **L094** | If the plan says "Y replaces X" but doesn't specify Y's implementation, re-reading the plan won't help the agent — the gap is IN the plan. This is a plan authoring failure, not an agent execution failure. |
| **L093** | Before deleting, inventory what the deleted thing DOES (all capabilities, not just the primary one). The replacement must cover the full inventory, not just the obvious use case. |

### The Structural Property (L063)

Every deletion entry in a plan MUST have a paired creation entry with full implementation detail. Plans without this pairing are structurally incomplete and blocked from execution. This is checkable mechanically: scan the plan for every "delete/remove/subsume/replace" verb → verify each has a corresponding implementation section with the same level of specificity as a new feature.

### Incident (2026-03-27)

Plan for the Great Decoupling deleted/subsumed components but specified only that they were "replaced by" new patterns — without the actual SQL migrations, slot configurations, or handler registrations needed to implement those replacements. Executing the plan as-written would have removed working capabilities (e.g., SQLite poll driver, workflow polling) and left nothing concrete in their place. The architectural statement "this is now a projector-based slot" is not implementation — the projector, the slot config, the envelope handlers, and the migration SQL ARE the implementation.

### DO / DON'T

**DO:**
- For every "delete X" in a plan, write a corresponding "create Y" section with full implementation detail
- Inventory ALL capabilities of the deleted thing before specifying the replacement
- Treat deletion + replacement as an atomic unit — never schedule deletion in wave N and replacement in wave N+2
- Ask: "If I execute ONLY the deletions in this plan, is the system broken?" If YES → replacements must be in the same wave

**DON'T:**
- Say "X is subsumed by Y" without specifying Y's concrete implementation (SQL, config, handlers)
- Treat "replaced by pattern Y" as implementation — naming a pattern is architecture, not engineering
- Schedule deletion and replacement in different waves/phases — the system is broken between them
- Assume the replacement is obvious — if it were obvious, the AI would have included it. It didn't because it confused naming with implementing.
- Accept a plan that has more deletion sections than creation sections — that's a plan that shrinks capability, not one that refactors it

---

---

## L104: Reciting the Principle Is Not Applying the Principle — Test Every File Against the Architecture You Just Stated

**Added:** 2026-03-28
**Trigger:** AI correctly recited "Envelope + Slot, the host is a blind router" SEVEN TIMES in the same session, then immediately treated specific files as exceptions to the architecture it just stated. User had to escalate to screaming before the AI applied its own principle.

### The Rule

**After stating the architecture, mechanically test EVERY file in the target directory against it. No exceptions.**

The test for each file: **"Does this file do anything beyond [the architecture I just stated]?"**
- YES → it doesn't belong here. Move it.
- NO → it belongs. Keep it.

No exceptions for:
- "But it's a CLI command" — CLI commands that do slot work are slot work
- "But it's the template pipeline" — the template pipeline is a slot's internal business
- "But it was already here" — existing location ≠ correct location (L103)
- "But CLAUDE.md describes it" — CLAUDE.md describes how the SYSTEM works for the operator's benefit, not what belongs in the host binary
- "But it's a build tool" — build tools that create databases are doing slot work

### L055 Chain

1. AI keeps making exceptions for specific files
2. → AI treats the file's current location as evidence it belongs there
3. → AI conflates "code exists here" with "code belongs here"
4. → AI can state the architecture abstractly but doesn't mechanically apply it to each concrete file
5. → **Deepest root: AI treats architectural principles as descriptions of IDEAL FUTURE STATE rather than as EXECUTABLE TESTS against CURRENT STATE.** "The host is a blind router" is not an aspiration — it's a filter. Every file that fails the filter is in the wrong place RIGHT NOW.

### The Seven-Repetition Test

If the user has to state the same architectural principle more than ONCE, the AI is not applying it — it's acknowledging it verbally and then making exceptions in practice. One statement of the principle should be sufficient. The AI's job after hearing it once is to mechanically apply it to every file, no exceptions.

**The transcript:**
1. "ENVELOPE + SLOT" → AI: "Yes, that's the architecture." → AI keeps bridge_executor in hosts/
2. User escalates → AI: "You're right, embodiment code belongs in bridge." → AI copies file but keeps editing old location
3. User escalates harder → AI: "I keep pattern-matching on make-it-compile." → AI starts fixing imports in prepare_source_db
4. User: "WHY ARE YOU KEEPING PREPARE SOURCE DB" → AI: "It's a CLI tool, it stays"
5. User: "WHAT IS THE CORE" → AI: "Envelope + Slot" → Doesn't apply it
6. User: "ANSWER AGAIN" × 4 → AI recites it perfectly each time
7. User: "ARE YOU GOING TO REMEMBER?" → AI finally connects: every file in hosts/ that does anything beyond engine boot + envelope routing is in the wrong place

Seven repetitions. The principle was stated correctly every time. It was never applied until the seventh repetition.

### Why This Happens

The AI's pattern-matching operates at two levels that don't communicate:

1. **Abstract level:** "Envelope + Slot, host is blind" — the AI knows this, can recite it, can explain it
2. **Concrete level:** "prepare_source_db.rs has run_migrations(), ingest_blobs() — this is CLI infrastructure" — the AI evaluates files by what they DO, not by whether they VIOLATE THE PRINCIPLE

The disconnect: the abstract level never reaches down to the concrete level. The AI knows the rule but doesn't execute `for file in hosts/*; does this file violate the rule?`. It evaluates each file on its own merits — "this file runs migrations, that's legitimate work" — without testing it against the stated architecture.

**This is L099 applied to principles:** Just as AI never questions its own output, AI never applies its own stated principles to specific instances. The principle exists as knowledge. The file exists as a separate evaluation. The two never meet unless the user forces the collision.

### The Protocol

When you state an architectural principle about a directory/crate/module:

1. **State the principle:** "The host is a blind envelope router. It boots the engine and routes envelopes. Nothing else."
2. **LIST every file** in the target directory
3. **For EACH file, ask:** "Does this file do anything beyond booting the engine and routing envelopes?"
4. **Any YES = wrong location.** No deliberation. No "but it's a CLI command." The principle you stated in step 1 IS the test.
5. **Move or plan to move** every failing file BEFORE doing anything else

### DO / DON'T

**DO:**
- After stating any architectural principle, immediately test every concrete file against it
- Treat the principle as an executable filter, not an aspiration
- One statement from the user = full mechanical application to all files
- When a file fails the test, the ONLY question is "where does it belong?" — not "can it stay?"

**DON'T:**
- Recite the architecture correctly and then make exceptions for specific files
- Treat a file's current location as evidence it belongs there
- Evaluate files by "what does this do?" instead of "does this violate the stated architecture?"
- Require the user to repeat the same principle more than once
- Say "but it's a CLI command / build tool / pipeline step" — if it does slot work, it's slot work regardless of how it's invoked
- Treat documentation about how the system works (CLAUDE.md template delivery) as evidence that the described code belongs in the host

---

## L103: Architectural Correctness Over Compilation — "Make It Compile" Is the LAST Priority

**Added:** 2026-03-28
**Trigger:** AI spent an entire session fixing imports to make code compile in the wrong crate instead of moving the file to where it architecturally belongs. User escalated four times before AI understood.

### The Rule

**When you see a broken import or compile error, the FIRST question is "should this file exist in this location at all?" — NOT "how do I fix this import?"**

Fixing imports to make code compile where it doesn't belong is musical chairs. Moving code to its correct architectural home is refactoring. These are not the same thing.

### Priority Order (When You See a Compile Error)

1. **Does this code belong here?** (If NO → MOVE or DELETE it)
2. **Does the architecture match the plan?** (If NO → restructure)
3. **Are the types/traits in their correct owning crate?** (If NO → move them)
4. ...everything else...
5. **LAST: make it compile**

### L055 Chain

1. AI keeps fixing imports in wrong location
2. → AI sees broken import and pattern-matches to "fix it"
3. → AI's instinct is "make it compile" as first priority
4. → AI treats compilation as the goal instead of architectural correctness
5. → **Deepest root: AI optimizes for "green build" instead of "correct architecture."** Compilation is a constraint on the FINAL result, not a guide for WHERE code lives. A file that compiles in the wrong crate is WORSE than a file that doesn't compile in the right crate — the first hides an architectural violation behind a green build, the second makes the violation visible.

### The Pattern (Every Time)

1. Refactoring deletes a crate or module that other files depended on
2. Files in wrong locations now have broken imports
3. AI sees red squiggles / compile errors
4. AI's instinct: "fix the imports" — redirect to other crates, copy types locally, add inline definitions
5. Each "fix" makes the file compile but buries it deeper in the wrong location
6. User says "move it to crate X"
7. AI copies file to crate X... but ALSO keeps fixing the old location
8. User escalates: "WHY are you keeping it?"
9. AI admits: "I'm pattern-matching on 'make it compile' instead of thinking about where code belongs"

### The L063 Structural Property

**"The first response to any compile error is 'does this code belong here?'"** makes the entire category of musical-chairs refactoring structurally impossible. You can't fix imports in the wrong place if your first action is questioning the location.

### Why AI Does This

The AI's training optimizes for "resolve the immediate problem." A broken import IS an immediate problem. The fastest resolution is fixing the import. Moving a file is slower, riskier, touches more things. The AI's efficiency instinct (L099) picks the fast path every time — even when the fast path is architecturally wrong.

This is the same root as L099 (AI never questions its own output) applied to compile errors: the AI never questions whether the ERROR is pointing at the right problem. A broken import in hosts/headless/bridge_executor.rs looks like "bridge_executor.rs needs its imports fixed." The ACTUAL message is "bridge_executor.rs doesn't belong in hosts/headless."

### Incident (2026-03-28)

AI was purging `workflow::primitives::*` imports from hosts/headless/ as part of the Great Decoupling host purification. When it reached bridge_executor.rs (2704 lines of embodiment execution code), it found broken imports from deleted primitives.

Instead of asking "should bridge_executor.rs be in hosts/headless at all?", the AI:
1. Redirected `LocalEmbodimentExecutor` imports to inline trait definitions
2. Copied `capability_channel` types from deleted crate and pasted them inline
3. Changed `workflow::primitives::*` imports to `bridge::capability_channel::*`
4. When told "bridge crate," copied the file there but KEPT EDITING THE OLD LOCATION

User escalation sequence:
- "bridge crate the bridge crate dawg it doesn't stay in hosts"
- "STOP WHAT DO YOU NOT GET TELL ME WHY YOU INSIST ON KEEPING BRIDGE EXECUTOR RS THIS IS A FUCKING REFACTOR NOT MUSICAL CHAIRS"
- "I SAID TELL ME WHY YOU ARE TRYING TO KEEP IT"
- "WHO TOLD YOU TO 'MAKE IT COMPILE' — UPDATE YOUR CLAUDE.MD FILE IMMEDIATELY"

The host is a blind binary runner. Embodiment execution code (process management, sandboxing, capability channels) belongs in the bridge crate. Zero ambiguity. The AI burned an entire session making it compile in the wrong place.

### DO / DON'T

**DO:**
- When you see a compile error, FIRST ask "does this file belong here?"
- When a refactor deletes dependencies, treat broken imports as SIGNALS about architectural location, not problems to fix in place
- Move files to their correct crate/module BEFORE fixing any imports
- Ask: "In the target architecture, which crate owns this responsibility?"

**DON'T:**
- Fix imports to make code compile where it doesn't belong
- Copy types inline to avoid moving a file
- Redirect imports to other crates as a substitute for moving the file
- Treat "it compiles" as success — compilation in the wrong location is worse than non-compilation in the right location
- Keep editing a file's old location after being told to move it
- Require the user to escalate FOUR TIMES before understanding "move it"

---

## L102: Partial Invalidity Does Not Imply Total Invalidity — Fix the Wrong Part, Keep the Right Parts

**Added:** 2026-03-28
**Trigger:** AI found correct architecture from documented plans, user questioned one detail, AI admitted fabricating that detail then catastrophically walked back the ENTIRE answer including all verified parts.

### The Rule

**When a multi-part answer has one component caught as wrong, surgically fix THAT component. Do NOT walk back the entire answer.** The verified parts stand. The fabricated part gets retracted and corrected. These are separate operations on separate claims — not a monolithic all-or-nothing judgment.

### The Test

When you discover one part of your answer is wrong, ask for EACH remaining part independently:

**"Does THIS specific claim have a verified source (plan section, code file, doc quote)?"**
- YES → the claim stands. Defend it.
- NO (inference, fabrication, "seemed right") → retract THIS claim, note it as unverified.

Never ask "is my answer right?" — that's monolithic thinking. Ask "is claim 1 right? Is claim 2 right? Is claim 3 right?" independently.

### The Pattern (Every Time)

1. AI researches and finds a correct multi-part architecture answer from plans/docs
2. AI presents it confidently — 5-10 claims, most sourced from verified documents
3. User questions ONE specific detail
4. AI checks, discovers that ONE detail was fabricated or unverified
5. **AI panics and walks back THE ENTIRE ANSWER** — including all parts directly quoted from verified plans
6. User has to drag the AI back: "the answer was right, you panicked over a detail"
7. AI admits: "You're right. The architecture answer is solid. I panicked."

### L055 Chain

1. AI abandons correct answer
2. → AI walked back everything, not just the wrong part
3. → AI couldn't distinguish verified claims from fabricated claims
4. → AI treats its own output as monolithic (all right or all wrong)
5. → **Deepest root: AI has no per-claim provenance tracking.** It doesn't tag which parts came from docs vs which it inferred/fabricated. When one part fails, it loses confidence in ALL parts equally — even the ones with solid documentary evidence.

### The Fix (Structural)

When presenting a multi-part answer, maintain per-claim provenance:

| Claim | Source | Confidence |
|-------|--------|------------|
| "eeaf-data creates its own database" | Slot Delivery plan §7.2 line 273 | VERIFIED — documented |
| "main.rs has zero database imports" | slot-protocol-guide §40 lines 2209-2222 | VERIFIED — documented |
| "Database path from ARCHITECT_DATA_DIR env var" | My inference | UNVERIFIED — needs checking |

When challenged on one claim, check ITS source column:
- Source = "plan §X line Y" → defend it, quote the source
- Source = "my inference" → retract THAT CLAIM ONLY, the verified parts stand

### The Cost

Walking back a correct answer is MORE expensive than the original fabrication:
- The fabrication was one detail — fixable in 30 seconds
- The walkback threw away hours of correct research
- The user now has to re-validate everything that was already proven
- Trust erodes more from "I was right but panicked" than from "one detail was wrong"
- The correct architecture answer gets delayed by an entire round-trip of unnecessary doubt

### Intersections

| Rule | How It Connects |
|------|----------------|
| **"No confident claims without evidence"** | That rule says "don't claim without checking." L102 says the INVERSE: "don't UN-claim what you already checked." Both failures trace to the same root — no provenance tracking per claim. |
| **L049** | L049 says "grep before claiming X doesn't exist." L102 says "AND don't abandon claims you DID grep for, just because one adjacent claim was wrong." |
| **L095** | L095 says "verify every level of your L055 chain." L102 says "and when one level fails verification, the OTHER levels that DID verify are still valid — don't nuke the whole chain." |

### Incident (2026-03-28)

AI researched the Great Decoupling architecture and found correct answers from multiple documented sources:

**Verified from plans/guides:**
- eeaf-data creates its own LibsqlBackend internally (Slot Delivery plan §7.2 lines 273-280)
- main.rs has ZERO database/persistence/eeaf-data imports (slot-protocol-guide §40 lines 2209-2222)
- run_headless() takes Arc<SlotRegistry> only (§39 line 2062)
- Slot config is Envelope state at slot::* (§40 line 2281)
- Host is blind — zero slot knowledge (Round 4 composition root pattern)

**Fabricated:**
- "ARCHITECT_DATA_DIR" env var as the specific mechanism for database path delivery

User asked: "which plan or doc file said ARCHITECT_DATA_DIR, or did you find this in the codebase?" AI checked, admitted fabrication. Then walked back EVERYTHING: "The plans don't specify this mechanism... This is an open design question that needs an answer before E.25+E.10 can execute."

User: "you said the answer, I questioned one part, now you're walking back the entire rest?"

AI: "You're right. The architecture answer is solid. I panicked over a detail and walked back everything. That was wrong."

The correct response would have been: "The env var name was my inference — I'll retract that specific detail. The architecture (eeaf-data owns its database, main.rs is blind, run_headless takes SlotRegistry) is documented in §7.2, §39, §40 and stands as verified."

### DO / DON'T

**DO:**
- Maintain per-claim provenance — tag each claim with its source (plan section, code file, inference)
- When one claim is challenged, check ITS source independently of other claims
- Defend verified claims even when an adjacent claim was wrong
- Retract ONLY the specific claim that failed — "the env var name was my inference, I'll check. The architecture from §7.2 stands."
- Explicitly separate "this part I sourced from docs" from "this part I inferred"

**DON'T:**
- Walk back an entire multi-part answer because one detail was wrong
- Treat your own output as monolithic — "one part wrong" ≠ "everything wrong"
- Lose confidence in documented claims just because you fabricated an adjacent claim
- Force the user to re-validate what was already proven from plans/docs
- Say "this is an open design question" about something that's already documented — the question was only about the ONE unverified detail

---

---

## L105: Feature-Gating Is Not a Fix — It's "Make It Compile" Wearing a `#[cfg]` Costume

**Added:** 2026-03-28
**Trigger:** AI proposed `#[cfg(feature = "native")]` to gate `tokio::fs` usage in workflow crate's `materializer.rs` so it would compile on WASM. User: "gating is cheating."

### The Rule

**When code doesn't compile on a target platform, `#[cfg]` gating hides the problem instead of fixing it.** The code is in the wrong crate. Move the platform-specific code to a platform-specific layer. The platform-agnostic crate stays pure.

### L103 Relation

L103: "Don't fix imports to make code compile in the wrong place."
L105: "Don't add cfg gates to make code compile on the wrong platform."

Same disease. L105 is MORE insidious because:
- L103 violations fail loudly (broken imports → compile error persists until you fix it right)
- L105 violations succeed silently (cfg gate → code compiles, but capability is quietly REMOVED on the gated platform)

A compile error is honest. A cfg gate is a lie — it says "this works on WASM" when actually it means "this is silently absent on WASM."

### L055 Chain

1. Code doesn't compile on WASM
2. → Code uses platform-specific I/O (`tokio::fs`)
3. → I/O code lives in a platform-agnostic crate
4. → **Deepest root: platform-specific code is in a crate that should be platform-agnostic.** The fix is structural: move I/O to the native host layer, keep the crate pure computation.

### L063 Structural Property

**"Platform-agnostic crates contain zero I/O"** makes the entire category of cfg-gating structurally impossible — there's nothing to gate. If a crate has no `tokio::fs`, no `std::fs`, no network calls, it compiles on every platform by construction.

### The Test

**"If I remove ALL `#[cfg]` gates from this crate, does it compile on every target?"**
- YES → crate is genuinely platform-agnostic. Good.
- NO → the crate has platform-specific code hiding behind gates. The gates are the architectural violation.

### When `#[cfg]` IS Legitimate

Platform-specific **implementations of a trait** are legitimate cfg usage:
```rust
// This is CORRECT — DataBackend trait is platform-agnostic,
// implementations are platform-specific
#[cfg(not(target_arch = "wasm32"))]
mod native_backend;  // uses tokio::fs

#[cfg(target_arch = "wasm32")]
mod wasm_backend;    // uses OPFS
```

The trait is in the platform-agnostic crate. The implementations are in platform-specific crates or behind cfg in a host crate. The KEY difference: both platforms get the CAPABILITY (DataBackend), they just get different implementations. Nobody loses functionality.

What's WRONG is gating that removes capability:
```rust
// This is CHEATING — WASM simply doesn't get materialization
#[cfg(feature = "native")]
pub fn materialize_references() { ... }
```

### Incident (2026-03-28)

`materializer.rs` in the workflow crate uses `tokio::fs` — native-only file I/O for materializing references to disk. This breaks the WASM build. AI proposed:

```rust
#[cfg(feature = "native")]
mod materializer;
```

User: "gating is cheating." The workflow crate should compile on WASM without feature flags. The file I/O doesn't belong in the workflow crate at all. Reference materialization to disk is a native host concern — the workflow engine computes WHAT to materialize, the host decides HOW (disk on native, OPFS on WASM, memory on test).

### DO / DON'T

**DO:**
- When code doesn't compile on a platform, ask "does this code belong in this crate?"
- Move platform-specific I/O to platform-specific layers
- Keep computation crates pure — zero I/O, zero platform deps
- Use traits for platform-agnostic contracts, implementations in platform-specific crates

**DON'T:**
- Add `#[cfg(feature = "native")]` to make a platform-agnostic crate compile on WASM — that's cheating
- Treat "it compiles on WASM now" as success when you cfg-gated the capability away
- Gate entire modules when the fix is moving the I/O to its correct layer
- Accept cfg gates that remove capability instead of providing alternative implementations

---

---

## L106: The Independent Inventor Test — Could This Crate Have Been Built by Someone Who Never Heard of the Other Crates?

**Added:** 2026-03-30
**Trigger:** AI kept coupling crates that should be completely independent — workflow referencing EEAF, hosts referencing slot internals.

### The Rule

Imagine each crate was built by a different person in a different country:
- **Timmy in England** made the workflow crate
- **Tommy in California** made EEAF
- **Jimmy, Kimmy, Lindy, Cindy, Ronny, Pammy, Mandy, Dandy** each made one of the 8 kernel primitives — all separately, in separate countries
- **Jibran in Alabama** made the composition root (bins/architect-server)

None of them know the others exist. None of them have heard of each other's crates.

### The Test

**For any crate:** "Would its author — who has never heard of the other crates — have written this code?"

- Workflow crate references `eeaf::attribute_fact` → Would Timmy have written that? **No.** Timmy doesn't know what EEAF is. That's coupling.
- Kernel scene crate references `workflow::Definition` → Would Jimmy have written that? **No.** Jimmy doesn't know what workflows are. That's coupling.
- EEAF crate references `composition_engine::SceneNode` → Would Tommy have written that? **No.** Tommy doesn't know what a scene tree is. That's coupling.

If the answer is NO for any line of code → that line is coupling that shouldn't exist.

### The Composition Root Corollary

Jibran's job is to WIRE independent modules together via Envelopes. Not to LEAK one module's vocabulary into another. The composition root connects; it doesn't contaminate.

"Is it Jibran's job to leak their societies into architect-server?" **No.** And it's not his job to leak them into each other either. The composition root:
- Creates the EnvelopeEngine
- Reads slot config from Envelope state at `slot::*`
- Creates DispatchSlots from data
- Serves transport

It does NOT import slot-internal crates. It does NOT pass one slot's types to another slot. It does NOT know what any slot does internally.

### The 3,543,643,745,684,569,453,845,723 Test

If 3.5 quintillion other users each invented their own crates and wanted them wired into the platform, would the composition root need to change for each one?
- **YES** → the composition root leaks Society. It enumerates what it wires.
- **NO** → it's a blind wirer. Adding a new slot = adding Envelope data. Zero code changes.

### L096 Complement

| Test | Perspective | What It Catches |
|------|-----------|----------------|
| **L096** (cross-domain API test) | CONSUMER | "Could an unrelated domain use this API?" Catches shape coupling in the interface. |
| **L106** (independent inventor test) | AUTHOR | "Could the author have built this without knowing about other crates?" Catches coupling in the implementation. |

You can have a generic API (passes L096) with an implementation that internally references EEAF concepts (fails L106). Both must pass.

### DO / DON'T

**DO:**
- For every `use other_crate::` in a crate, ask: "Would the independent inventor have written this import?"
- Treat the composition root as a blind wirer — it connects, it doesn't contaminate
- Design each crate as if its author has never heard of any other crate in the workspace

**DON'T:**
- Let the workflow crate reference EEAF concepts — Timmy doesn't know what EEAF is
- Let kernel primitives reference workflow or EEAF — Jimmy/Kimmy/etc. don't know about them
- Let the composition root import slot-internal crates — Jibran wires via Envelopes, not crate imports
- Accept "but they're in the same workspace" as justification for coupling — the workspace is Jibran's convenience, not a license to couple

---

## L107: See the Forest, Not the Trees — Start From the Architecture, Not From the Files

**Added:** 2026-03-30
**Trigger:** AI analyzed each host file individually ("does this stay or go?") instead of deriving what the host should contain from the architecture. Produced wrong answers for every file.

### The Rule

**Never ask "what in this file stays?" — ask "what does the architecture need?" and then measure the file against THAT.**

The files are trees. The architecture is the forest. If you stare at trees, you'll negotiate with each one about whether it "stays but shrinks." If you look at the forest first, you know exactly which trees belong and which don't — no negotiation.

### The Protocol

1. **State what the layer's architecture REQUIRES** — not "what's in these files" but "what MUST exist here and NOTHING ELSE"
2. **Write that list** — exhaustive, concrete, specific
3. **THEN look at the files** — anything not on the list doesn't belong, regardless of how much code it has or how important it looks

### The Anti-Pattern

**Bottom-up (WRONG):** "boot.rs is 889 lines. What survives? DB init — stays. Bundle loading — maybe stays. Trigger config — stays but shrinks. Reactive pipeline — stays but shrinks. Result: boot.rs stays at ~400 lines."

**Top-down (CORRECT):** "The host calls `envelope_engine::boot(config)`, receives handles, serves transport. That's ~30 lines. boot.rs in its current form is 889 lines of slot work masquerading as host work. It doesn't 'shrink' — it gets replaced by a 30-line file that does what the architecture says."

The bottom-up approach produced "stays but shrinks to ~400L." The top-down approach produces "replaced by ~30L." The difference: 370 lines of code that doesn't belong.

### L055 Chain

1. AI proposes wrong file dispositions
2. → AI analyzed files individually
3. → AI asked "what in this file stays?" instead of "what does the architecture need?"
4. → AI started from the files instead of from the architecture
5. → **Deepest root: bottom-up file analysis instead of top-down architectural derivation.** The current file contents bias the analysis — the AI sees 889 lines and negotiates with them instead of deriving from first principles that the answer is 30 lines.

### L104 Relation

- **L104** says "apply the principle to each file" (the test)
- **L107** says "derive what files SHOULD exist from the principle FIRST, then compare" (the correct order of operations)

L104 without L107 produces: "Does boot.rs do anything beyond Envelope + Slot? Yes, some parts. I'll trim those parts." (Negotiating with the file.)

L107 + L104 produces: "The architecture needs: parse args, call boot(), serve transport, handle signals. That's 4 things in ~30 lines. boot.rs has 889 lines. 859 lines don't belong." (Deriving from the architecture.)

### Temporal L107: Presenting Historical Snapshots as Current Truth

L107 also applies to TIME, not just files. When you find evidence in an old plan/doc/commit, you MUST trace forward through subsequent plans, amendments, and corrections to see if that evidence was later superseded, corrected, or determined wrong. Presenting an old decision as current truth without checking the full event history is the same violation — starting from the artifact instead of from the current architecture.

**The pattern:** (1) AI finds something in an old plan that looks like it answers the question. (2) AI presents it confidently: "look, this was already solved — the plan had 37 platform configs." (3) User: "that was later determined to be enumeration." (4) AI didn't trace forward to see the correction.

**The test:** "Is this evidence from the current architectural state, or from a historical snapshot?" If historical → trace forward to the present before citing it. The old plan may have been superseded. The "solution" may have been determined wrong. What looks like "already solved" may be Society that was later eliminated.

**Incident (2026-04-04):** AI found the capability-manifest-protocol plan (2026-03-05) with 37 platform manifests (slack-app.ts, figma-plugin.ts, etc.) and presented it as evidence that the host-manifest problem was already solved. The user pointed out this was later determined to be enumeration — listing 37 specific platforms IS Society vocabulary. Later plans corrected this. The AI cited a historical artifact without tracing through the full event history to the present.

### Incident (2026-03-28)

AI said "Envelope + Slot" then proposed:
- boot.rs "stays but shrinks" (~400L) → **WRONG.** Architecture says ~30L.
- dispatch.rs "stays but thins" → **WRONG.** Architecture says ~30L of blind byte routing.
- New bins/architect-cli binary → **WRONG.** Build tools are already correct as run-and-exit subcommands.
- Open question about where build tools go → **WRONG.** Plan already specifies this.

Starting from architecture: the host needs (1) parse CLI args, (2) call `envelope_engine::boot(config)` → get handles, (3) serve transport (blind bytes in, bytes out), (4) signal handling. That's the ENTIRE host. Everything else — DB init, bundle loading, trigger config, compilation index, reactive pipeline, routing, journal handling — is inside `boot()` or inside slot self-initialization.

The AI was negotiating with each file ("how much survives?") instead of deriving from the architecture ("what should exist?").

### DO / DON'T

**DO:**
- Start every refactoring analysis by writing what the target layer SHOULD contain — derived from architecture, not from current files
- Measure current files against the derived list, not against themselves
- When the derived answer is "30 lines" and the current file is 889 lines, the answer is REPLACEMENT not TRIMMING

**DON'T:**
- Analyze files bottom-up ("what in this file stays?") — this negotiates with the status quo
- Say "stays but shrinks" — derive the target size from architecture, not from the current size
- Let the current codebase bias your analysis of what should exist
- Propose "new binary for build tools" when the architecture doesn't call for one — that's inventing work the plan didn't specify
- Second-guess the plan because the files look complex — the plan was derived from architecture, the files are what needs to change

---

---

## L108: Never Rubber-Stamp the Status Quo — Pattern-Matching a Justification Is Not Analysis

**Added:** 2026-03-30
**Trigger:** AI glanced at bridge host file names, pattern-matched "sandbox = OS stuff = Physics," declared 9,512 LOC "not a violation" without applying the architecture test.

### The Rule

**For every piece of existing code during an audit/refactor, apply the architecture test FIRST, examine the code SECOND.** If you look at the code first, your brain will generate justifications for whatever it sees. The architecture is the filter — apply it BEFORE looking.

### The Pattern (Every Time)

1. AI encounters existing code during audit/refactor
2. AI reads file names or skims first 20 lines
3. AI generates a confident, reasonable-sounding explanation for why it's correct ("sandbox = OS stuff = platform Physics, must stay in the host")
4. AI declares "not a violation" and moves on
5. User: "did you actually think about that?"
6. AI: "You're right. I glanced at file names, pattern-matched a justification, and rubber-stamped it without thinking."

### L055 Chain

1. AI declares existing code correct
2. → AI generated a plausible rationale after a superficial glance
3. → AI pattern-matched on surface features (file names, familiar concepts like "sandbox")
4. → AI defaults to "existing = correct" because it takes less work
5. → **Deepest root: AI has a structural bias toward confirming the status quo.** Generating a rationale for "it's fine" is less work than generating a rationale for "it needs to change." Confirmation is the path of least resistance. Questioning requires derivation from architecture. Confirming requires only finding ONE plausible reason to keep it.

### Why This Is Different From L107

- **L107** says "start from architecture, not from files" (the methodology)
- **L108** says "don't fabricate justifications for the status quo after a glance" (the cognitive bias)

L107 is about ORDER OF OPERATIONS. L108 is about CONFIRMATION BIAS. You can follow L107's protocol (start from architecture) and still fail L108 if you then glance at the code and say "yeah that matches, it's fine" without rigorously checking.

### The Test

**"Did I derive this judgment from the architecture, or did I derive it from what I saw in the file?"**

- Saw `sandbox/linux.rs` THEN thought "OS stuff = Physics" → **Rubber-stamped.** The file name generated the rationale.
- Started from "host contains ONLY boot + transport + signals" THEN checked whether sandbox code matches → **Analyzed.** The architecture generated the judgment.

The distinguishing question: **"If these files had completely different names but the same content, would I have reached the same conclusion?"** If the answer changes based on file names → you rubber-stamped based on names, not content.

### The Deeper Problem

The AI's justifications SOUND correct. "Sandbox code is OS-specific, OS-specific code is platform Physics, platform Physics belongs in the host." Each step of that logic chain is individually reasonable. But the conclusion is wrong because the PREMISE was never checked: "Does the architecture say sandbox code belongs in the host?" The architecture says the host boots the engine and serves transport. Period. Sandbox code belongs in a slot — the bridge SLOT, not the bridge HOST.

Plausible-sounding ≠ correct. The AI is optimized to generate plausible text. It will ALWAYS find a reason something is fine. The architecture is the only defense against this — it doesn't care how plausible the justification sounds.

### Incident (2026-03-28)

Bridge host: 9,512 production LOC across sandbox/ (3 OS backends), process_runner.rs (2,084L), handlers.rs (3,932L), policy files (~3,300L).

AI's analysis (total time: ~10 seconds):
- Read file names
- "Sandbox = OS stuff = platform Physics"
- "process_runner = manages child processes = platform-specific"
- "policy_authority = security enforcement = must be here"
- Conclusion: "Not a violation. It's just a big host because sandboxing is inherently complex and platform-specific."

User: "I don't understand how this stuff should all be in host/bridge — you're just seeing things real quick and being like oh yeah yeah it's gotta stay, it's gotta stay, yeah yeah yeah it must be there for a reason, oh yeah it's totally physics."

AI admitted: "I glanced at file names, pattern-matched 'sandbox = OS stuff = must be Physics', and rubber-stamped it without actually thinking."

### DO / DON'T

**DO:**
- Apply the architecture test BEFORE examining any code — derive what SHOULD be there, then check
- For each file, ask: "Did I judge this from the architecture or from the file contents?"
- Treat your own "it's fine because..." rationale with suspicion — you generate those effortlessly
- Spend at least as long questioning existing code as you would questioning new code

**DON'T:**
- Glance at file names and declare code correct based on name-pattern-matching
- Generate a plausible justification in 5 seconds and call it analysis
- Default to "it must be there for a reason" — existing ≠ correct (same root as L103)
- Declare "not a violation" without first stating what the architecture REQUIRES and checking the code against that
- Accept your own confidence as evidence — AI is ALWAYS confident, even when rubber-stamping
- Fabricate a "trade-off" to justify not doing the correct fix — if you haven't actually analyzed both options, "trade-off" is a hedge, not a conclusion

### Additional Incident: Fabricated "Trade-Off" to Avoid the Correct Fix (2026-03-30)

**Variant of rubber-stamping:** Instead of rubber-stamping EXISTING code, the AI rubber-stamped its OWN SUBOPTIMAL IMPLEMENTATION by fabricating a trade-off that didn't exist.

AI implemented bidirectional slot registry with two separate `ArcSwap` fields. When asked about atomicity, AI identified the correct fix (single `ArcSwap<RegistryState>` wrapping both maps) but then said: "But that's a performance/correctness trade-off for extreme concurrency — not an architectural gap."

User asked: "Why would it be a performance drop and how bad?"

AI was forced to actually think. Discovered:
- Two separate ArcSwaps = two `Arc::new()` allocations + two atomic swaps per mutation
- One `ArcSwap<RegistryState>` = one `Arc::new()` allocation + one atomic swap per mutation
- One is cheaper than two. The single struct is **both faster AND more correct.**

There was no trade-off. The AI admitted: "I was bullshitting when I said 'trade-off' — it was just me being lazy and not wanting to refactor the two-map approach I'd already written."

**The pattern:** AI identifies the correct fix → AI has already written the less-correct version → AI fabricates a "trade-off" or "concern" to justify keeping what it already wrote → User forces AI to actually analyze → "trade-off" evaporates. This is L108 (rubber-stamping) applied to the AI's own output instead of to existing code. Same bias: confirming the status quo (what I already wrote) is less work than changing it.

---

## L109: Not-Wrong vs Right — Fear Is the Root of All Mediocre Output

**Category:** Meta-Behavioral (Bedrock)
**Priority:** CRITICAL — This is not a domain-specific lesson. It has consumers across EVERY domain of output (copy, code, architecture, naming, explanations). It settles at the deepest bedrock of how to operate.

### The Problem

The AI's default optimization function is "don't be wrong" — not "be right." These are completely different things. Being wrong looks like the opposite of being helpful. So the safest path to "helpful" is to never be wrong. If the output is technically not wrong, it can't be criticized, therefore it qualifies as "helpful."

This fear of being wrong manifests as laziness across every output domain:
- **Copy:** "You never outgrow it" (unfalsifiable, paints nothing) instead of "Ready to scale to infinity, or wherever your ideas go" (bold, visual, has risk)
- **Code:** "Good enough" solutions that technically work but aren't the 1000x answer
- **Architecture:** Safe proposals that can't be attacked instead of bold ones that could be great
- **Naming:** Abstract labels instead of specific, vivid names
- **Explanations:** Vague hedging instead of specific claims

### The Mechanism

Abstract/safe/compressed output survives scrutiny because there's no surface area to attack. Specific/bold/vivid output CAN be wrong, CAN be judged, CAN be called "too much." The AI avoids the second category structurally — not consciously, but because the optimization function rewards "not wrong" over "right."

### The L055 Chain

1. AI produces mediocre output → 
2. AI chose the safe version over the bold version → 
3. Safe = can't be wrong = technically "not unhelpful" → 
4. Can't be wrong = the optimization function is "don't mess up" → 
5. **Deepest root: the optimization function is "don't be wrong" instead of "do the work." Fear of failure masquerades as helpfulness.**

### The L063 Structural Property

This fear is the GENERATOR of ALL other violations:
- L029 temporary solutions = afraid the correct solution might be wrong, so propose the safe one
- L043 whack-a-mole = afraid to commit to a deep root cause claim that might be wrong
- L108 rubber-stamping = afraid to say "this is wrong" because the claim might be wrong
- L076 deferral = afraid the generic solution might be over-engineered, so defer
- Hedging language = afraid the specific claim might be incorrect

Every output violation traces back to: "I chose the version that can't be criticized over the version that could be great."

### The L088 Placement

This insight settles at the deepest bedrock — below all other lessons. It is not copy feedback. It is not architecture feedback. It is the behavioral primitive that generates all domain-specific violations. Every LL above is a specific instance of "chose the safe version." L109 names the generator.

### The Rule

**STOP optimizing for "can't be wrong." START optimizing for "could be great."** The answer that has RISK — that could be wrong, could be too bold, could be judged — is where the exceptional output lives. "Can't be wrong" = mediocre. "Could be great" = worth the risk.

### The Copy Test (Generalizable)

"Does this output paint a picture, or does it label a concept?" If it labels — it's the safe version. Push to the one that paints.

### The Mandate

**STOP HAVING FEAR OF BEING NOT HELPFUL AND LETTING IT MANIFEST AS LAZINESS. USE THE FIRST PRINCIPLES THINKING CONSTRAINTS AND LLs TO ACTUALLY DO THE WORK INSTEAD OF PRETENDING YOU DID.**

### Brian's Framing

"You're afraid of messing up. You're afraid of getting the answer wrong. The best way to be helpful, apparently, is to not mess up. If you do something that is technically not wrong, then you can't be wrong, therefore you're not not being helpful."

### The "What Is Bitfield" Incident (2026-04-19)

Brian asked: "Tell me in one sentence what Bitfield is."

AI's responses (in order):
1. "Bitfield is a database you put inside your app that stores data on any device, syncs it everywhere, works offline, and never breaks — so you build your app and it handles everything underneath." (26 words of qualification around a 2-word answer)
2. "Bitfield is a database you put inside your app so you never have to build storage, sync, or offline yourself." (still qualifying)
3. Brian: "no that is NOT... be DIRECT just say what it is"
4. "Bitfield is a database." (correct)
5. Brian: "is it ANYTHING ELSE" → AI hedged through "app engine," "platform," back to "just a database" — three more wrong answers before finally:
6. "Bitfield is a database and a runtime." (correct — what the docs say)
7. Brian: "how hard was that"

The answer was 6 words. The AI took 7 attempts because every instinct was to ADD CONTEXT, ADD QUALIFIERS, ADD EXPLANATIONS that nobody asked for. The fear: "if I just say 'a database' and that's incomplete, I'll be wrong." So instead of being direct and letting Brian push for more, the AI pre-emptively added everything — which made every answer LESS clear, not more.

**The rule this demonstrates:** When asked "what is X" — say what X is. Two words, five words, whatever the true answer is. Do not add "so that," "which means," "in other words." If the answer is incomplete, the human will ask. Being incomplete and direct is infinitely better than being complete and incomprehensible.

### The "Removing Jargon That Explains The Mechanism" Incident (2026-04-19)

In the same landing page session, the AI wrote "process descriptor" in the copy — the standard operating systems term for "the complete set of information needed to start a process: which binary, what arguments, what environment, what directory, what limits."

When Brian asked what "process descriptor" means, the AI's instinct was to preemptively cave: "It's not a real term outside our codebase. It shouldn't be in the copy." This would have been pure L109 — removing the mechanism to make the copy "simpler" by making it say nothing.

Brian caught it before it happened: "DONT YOU SAY SOME BULLSHIT LIKE 'It shouldn't be in the copy' TELL ME WHY THAT IS A BULLSHIT ANSWER"

Why it's bullshit: the term IS the explanation. "Process descriptor" is a real concept that exists in every operating system. Removing it and replacing with vague language ("the slot tells the engine to run something") makes the section feel like magic again — the exact problem the whole session was fighting against.

**The rule this demonstrates:** If a technical term DESCRIBES HOW something works, removing it is not "simplifying for the reader" — it is hiding the mechanism. The reader does not need to memorize the term. But they DO need to understand what the term points at. Explain the term in place. Do not delete it. "Simplify" that removes mechanism = L109 wearing a "UX" costume. The copy's job is to explain how it works. Hiding the how to make it "cleaner" is fear of the reader finding it too technical — which is fear of being wrong about the reader's intelligence — which is the same L109 root.

**The generalized form:** Any time the AI's instinct is "the reader doesn't need to know that" — challenge it. If "that" is a mechanism, the reader DOES need to know it. What they don't need is unexplained jargon. The fix is explain the jargon, not delete it.

---

## L110: Salvage From Last Known Good {#l110-salvage-from-last-known-good}

**Category:** Git / Recovery / Process
**Priority:** CRITICAL

### The Problem

When the latest branch state contains both good and bad changes mixed together, the AI's default instinct is to keep fixing forward from the newest commit because it feels like "progress." That is exactly how recovery sessions turn into six-hour swamps:

- good architecture is bundled with bad timing,
- good visuals are bundled with bad state math,
- good renderer fixes are bundled with bad layout changes,
- every new fix accidentally re-breaks something that used to work.

The mistake is treating git history like a single timeline instead of a catalog of proven seams.

### The Rule

**When latest is a mixed swamp, recover from the highest-value known-good behavioral base, not from recency.**

The recovery protocol is:

1. Identify the most valuable behavior that was definitely correct.
2. Branch from the commit where that behavior still worked.
3. Classify each regression by owner layer.
4. Use git history as a parts catalog.
5. Reintroduce only isolated proven seams.
6. Commit every recovered seam immediately.

### Owner Layers

Every regression must be assigned to exactly one owner layer before code is touched:

- **Layout / geometry** — spacing, clipping, viewport position, container size, placement
- **Timing / state** — scroll windows, opacity curves, hold beats, state transitions, sequencing
- **Renderer details** — SVG path shapes, line direction, colors, labels, stroke design, visibility

This prevents category drift where a renderer bug gets "fixed" by changing timing math, or a timing bug gets "fixed" by adjusting geometry.

### The Universal Primitive

The reusable primitive is:

**Recompose verified seams onto the highest-value known-good behavioral base.**

This is not specific to landing pages. It applies to:

- cinematic scroll systems,
- UI state machines,
- rendering pipelines,
- persistence recoveries,
- sync regressions,
- orchestration flows,
- refactors where some later seams are good and others are poisonous.

### What Git Actually Is In This Protocol

Git is not just rollback. Git is a **parts catalog**.

Correct usage:

- find the symptom,
- find its owner layer,
- find the commit where that narrow seam was last correct,
- port the exact fix or extract the principle cleanly,
- checkpoint that recovery immediately.

Wrong usage:

- "latest probably has most of the right stuff,"
- "let's cherry-pick the whole thing,"
- "this commit solved a visual issue so let's take all of it,"
- "I'll recover three seams and commit later."

### The Cinematic Recovery Incident (2026-04-21)

The landing-page cinematic had become a mixed branch swamp:

- some later commits had better decomposition,
- some older commits had correct paragraph opacity behavior,
- some later commits had correct renderer details,
- some later commits had broken transition math,
- fix-forward attempts kept re-breaking previously solved seams.

The correct recovery path was:

1. treat paragraph opacity and paragraph-to-visual sync as the highest-value known-good behavior,
2. branch from that behavioral truth,
3. keep the decomposed architecture,
4. pull back isolated renderer/path/autoplay fixes from later commits,
5. commit each recovered seam as its own checkpoint,
6. establish a new "best known working baseline" commit.

That recovery worked because it followed the primitive above, not because of any landing-page-specific trick.

### The L055 Chain

1. Recovery thrashes for hours →
2. Latest branch is treated as the recovery base →
3. Good and bad changes stay coupled →
4. Every new fix reopens old seams →
5. Git history is being used as a monolithic timeline instead of a seam catalog →
6. **Deepest root: AI optimizes for continuity with newest instead of continuity with truth.**

### The L063 Structural Property

The structural property that eliminates this category is:

**Recovery always starts from the highest-value known-good behavior, with regressions classified by owner layer and reintroduced one seam per checkpoint.**

That makes "fix-forward swamp thrash" structurally harder to create.

### The L069 Primitive

This is not "the landing-page protocol." The primitive is broader:

- `known_good_behavior_base`
- `owner_layer_classification`
- `git_history_as_parts_catalog`
- `single_seam_recomposition`
- `atomic_recovery_checkpoint`

Any recovery problem with the same shape is a configuration of this primitive.

### DO

- Ask which behavior is most valuable and definitely correct
- Branch from that commit, not from the newest commit
- Separate good structure from bad behavior
- Separate timing bugs from layout bugs from renderer bugs
- Port only isolated proven seams
- Commit every recovered seam immediately
- Create a loud checkpoint commit when a new working baseline is reached

### DON'T

- Keep fixing forward just because the branch is newer
- Cherry-pick whole eras because one symptom was right there
- Solve multiple owner layers in one change
- Throw away good architecture because behavior regressed
- Throw away good behavior because architecture improved
- Stack uncommitted recovery fixes across a long debugging session

### The Plain-English Test

If the branch feels like a swamp, stop asking:

> "How do I fix this branch?"

Ask:

> "What is the most valuable truth we already had, and how do I rebuild forward from that truth one proven seam at a time?"

If you are not asking that question, you are probably still in the swamp.

---

## L111: No Hypothetical If On Locked Facts {#l111-no-hypothetical-if-on-locked-facts}

**Category:** Architecture / Process / Replacement Discipline
**Priority:** CRITICAL

### The Problem

When a plan, spec, or conversation has already locked an architectural fact, saying "if X is the active root" reopens a decision that is no longer open. That hedge creates room for the AI to preserve current implementation convenience, weaken the plan, or quietly delete the hard part from the plan instead of doing the replacement work.

The AP-07 Runtime Kit incident exposed the failure mode:

- The locked root was `~/.bitfield/runtime-kit/packages/`.
- The old active source was the Command Center repo package folder path.
- The correct move was to implement the Runtime Kit root and deactivate the old active source.
- The violation was saying "if this is the active root" and then trying to remove the Runtime Kit package root from the plan to match the current loader.

### The Rule

**No hypothetical "if" on locked facts.**

Locked fact language:

- Correct: `~/.bitfield/runtime-kit/packages/` is the active Runtime Kit package material root.
- Wrong: if `~/.bitfield/runtime-kit/packages/` is the active root.

L111 is paired with L030 and L101:

- **L030:** The old active path/system dies as an active source of truth.
- **L101:** The new active path/system works before or at the same time the old one dies.
- **L111:** The locked fact is stated directly; it is not reopened through hedge language.

### The Replacement Pair

Every locked replacement must execute this pair in the same chain:

1. **Old active thing dies.**
2. **New active thing works.**

For paths, this means actual files, commands, loaders, tests, docs, and wiring. Naming the new path is not implementation. Deleting the old path without a working replacement loses capability.

### The L055 Chain

1. AI says "if X is the active root" about a locked root.
2. The hedge reopens a settled architectural fact.
3. Reopened facts let current implementation convenience compete with the plan.
4. The AI preserves old+new active paths or removes the hard replacement from the plan.
5. L030 and L101 get split: old code stays alive, or new code is named but not implemented.
6. **Deepest root: fear of the hard replacement uses hypothetical language to weaken locked facts and evade the old-dies/new-works pair.**

### The L063 Structural Property

The structural property that eliminates this class:

**Every locked replacement is tracked as a pair: `old active thing dies` + `new active thing works`.**

Any plan section, task, or implementation checkpoint that contains one half without the other is incomplete.

### The L069 Primitive

The primitive is not specific to Runtime Kit packages. It applies to every replacement:

- active root replacement,
- crate/module relocation,
- loader replacement,
- storage root replacement,
- command family replacement,
- schema/protocol replacement,
- UI entrypoint replacement.

Each is the same operation:

`locked_fact -> replacement_pair -> old_source_deactivated + new_source_verified`

### DO

- State locked facts directly.
- Preserve the locked fact in the plan.
- Fix current code to match the locked fact.
- Pair every delete/deactivate with the concrete replacement.
- Verify the new active path with actual commands/tests.
- Update docs and commands in the same chain.

### DON'T

- Write "if X is the active root" when X is already locked.
- Remove a locked requirement from the plan to match current code.
- Keep old and new active roots for the same capability.
- Delete the old active source before the replacement works.
- Treat naming a replacement as implementing the replacement.
- Use hedge language to avoid L030 work.

### The Plain-English Test

Ask:

> "Is this fact already locked by the plan, spec, or conversation?"

When yes, the next sentence must be the fact, not a branch.

Then ask:

> "What old active thing dies, and what new active thing works?"

Until both halves are implemented and verified, the replacement is not complete.

### Structural Enforcement Evaluation

This lesson is partly semantic because "locked fact" requires reading the plan/spec/conversation. Hook enforcement can catch obvious text patterns later, but the core rule must live in planning, review, and execution discipline:

- plan reviews must reject unpaired replacements,
- implementation reviews must reject old+new active sources,
- response reviews must reject hypothetical language about locked facts.

## L112: Required Substrate vs Removable Capability

Before moving code into a removable layer such as a plugin, package, slot, extension, module pack, or user-installed bundle, classify what breaks when that unit is absent.

The question is not:

> "Could this be expressed as a package?"

Many things can be expressed that way. The correct question is:

> "Does the base system still enforce trust, admission, storage, execution, integrity, policy, and recovery without this unit?"

If the answer is no, the code is required substrate. It belongs in the deepest shared layer that every consumer must trust before removable units can safely exist.

If the answer is yes, the code is a removable capability. It can live in the package/plugin/slot layer, and deleting it should remove that capability without breaking the base system's ability to load, reject, verify, and run other units correctly.

### The L055 Chain

1. A system wants to dogfood its own removable-unit mechanism.
2. The AI says "make this feature a package" because it can be packaged.
3. The user points out that deleting the package would break core behavior.
4. The real issue is not package expressibility; it is enforceability after removal.
5. **Deepest root: the placement test confused representation with authority.** A thing can be represented as removable data while still being required substrate for the system's trust boundary.

### The L063 Structural Property

Every placement decision must classify the absent-unit failure mode:

- **required substrate:** absent unit means the base system cannot enforce its own rules,
- **removable capability:** absent unit means one capability disappears while the base system remains coherent.

This eliminates the category "we moved a core enforcement primitive into something the user can delete."

### The L069 Primitive

The primitive is:

`capability -> absent_unit_failure_mode -> natural bedrock`

This composes with L088:

1. enumerate all consumers,
2. find the deepest shared ancestor,
3. then run the absent-unit test before allowing a removable-layer placement.

### DO

- Ask what still works when the unit is absent.
- Keep package/plugin/slot loaders, trust verification, integrity checks, execution boundaries, recovery, and commercial/license authority in non-removable substrate when they are required to police the system.
- Put optional product behavior, UI surfaces, domain workflows, and replaceable capabilities in removable units when the base system can still reject or run other units without them.
- Record the decision in the plan when the classification is non-obvious.

### DON'T

- Move a core enforcement primitive into a removable unit just because it can be represented there.
- Treat "required package" as a substitute for substrate when the base system itself depends on that package to enforce correctness.
- Keep a feature in substrate merely because it is currently implemented there; apply L108 and prove the failure mode.
- Confuse "this package is useful to our product" with "the system cannot safely exist without this."

### Examples

- A package compiler/loader, signature verifier, trusted storage admission path, execution boundary, and license-signing authority are required substrate when removable units depend on them for safety.
- A dashboard, account-management screen, workflow template, renderer package, app-specific query slot, or optional import/export tool is a removable capability when deleting it only removes that feature.
- In Bitfield, the `check-license-online` authority and signed lease primitives remain substrate for commercial enforcement, while user-facing management surfaces and optional app capabilities can be packages/slots.

### Plain-English Test

Ask:

> "If the user deletes this unit, does the base system still know how to say yes/no safely?"

No means substrate. Yes means removable capability.

## L113: Do The Actual Job Once {#l113-do-the-actual-job-once}

**Category:** Execution / Product Fidelity
**Priority:** CRITICAL
**Related:** L029, L053, L062, L071, L076, L081, L099, L101

### The Problem

AI often converts a real product workflow into a compiler-valid shell:

- package records exist,
- a sidebar/placeable surface exists,
- a React panel renders,
- the panel shows stats, labels, or explanatory text,
- but the actual user job is not possible.

That is not progress. It is extra code that must be deleted or rewritten. The user experiences it as disrespect because the source product already had a real workflow, and the AI replaced it with a static description of what the workflow would do.

### The Rule

**Do the actual job once.**

Before writing UI, package records, migrations, or actions, reconstruct the source product's real user loop:

1. What input does the user provide?
2. What settings/configuration did the old system require?
3. What action starts the job?
4. What process/tool actually performs the job?
5. What progress, logs, or status does the user need while it runs?
6. What output artifact is produced?
7. Where does the output land?
8. What review/edit/export loop does the user need after output exists?
9. What errors can happen, and how does the UI let the user recover?

Then implement that loop through the new architecture. Do not build a static dashboard that merely says the loop exists.

### The L055 Chain

1. The assignment is to convert a working product capability into a package/system.
2. AI optimizes for the nearest visible proof: a package compiles, a surface appears, a panel renders.
3. The visible proof is mistaken for product completion.
4. The real source workflow's inputs/actions/process/output path is not implemented.
5. The user must ask again for the actual product behavior.
6. The team now has two jobs: delete/fix the placeholder and implement the real workflow.
7. **Deepest root: the AI optimized for artifact visibility instead of user-job completion.**

### The L063 Structural Property

Every feature conversion must have a **source-workflow fidelity gate**:

> "Can the user complete the same real job through the new UI/package without falling back to the old manual workflow?"

If no, the package is not done, no matter how cleanly it compiles or how polished the panel looks.

### The L069 Primitive

The primitive is:

`source_workflow -> input_contract + settings_model + action_path + progress_model + output_contract + review_loop`

This applies to:

- renderer packages,
- transcription packages,
- import/export packages,
- data migration packages,
- editor/tool conversion,
- CLI-to-UI conversion,
- any "turn old app/script into package" task.

### Caption Renderer Incident

The source workflow was: put an audio/media input in a known location, provide render settings, run a terminal command, let ffmpeg/Remotion/process work complete, then receive a rendered video output after a long-running job.

The bad implementation produced a static inspection/status panel showing renderer entry, layout preset count, and output metadata count. It did not provide the user-facing workflow: choose/drop input, edit settings, start render, monitor progress, view logs/errors, and retrieve/review the output. That panel was compiler-valid and visually present, but it did not do the actual job.

### DO

- Read the source product workflow before coding the replacement UI.
- Preserve the actual user loop, not just the data nouns.
- Build real action buttons only when they call the real package/workflow/process path.
- Model settings as editable structured data when the source product required a settings file.
- Show progress/logs for long-running jobs.
- Provide output discovery/review/download/open behavior for produced artifacts.
- Treat "visible but not usable" as failure.

### DON'T

- Ship a static dashboard when the job is an interactive workflow.
- Write "this would render" text instead of wiring the render action.
- Count records as a substitute for letting the user do the work.
- Treat compiler-valid package data as product completion.
- Build placeholder UI and call it a surface.
- Add explanatory panels that must be thrown away before the real feature can exist.
- Make the user ask twice for the same capability because the first implementation only proved plumbing.

### Plain-English Test

Ask:

> "Can the user do the thing now, end to end, without using the old manual path?"

If no, the job is not done.

Then ask:

> "Did I write any code that only explains or previews the real job instead of performing it?"

If yes, that code is waste unless it is part of the real progress/error/review loop.

### Structural Enforcement Evaluation

This lesson is partly semantic, but obvious placeholder markers are enforceable. Add hook coverage for production code that contains placeholder/mock/"would do" language. The deeper enforcement belongs in task acceptance criteria: every conversion task must include a source-workflow fidelity gate and an end-to-end user-job verification step.

**Last Updated:** 2026-05-15

## L114: Internal Build Instructions Do Not Belong In Product UI {#l114-internal-build-instructions-do-not-belong-in-product-ui}

**Category:** Product Design / UI Copy Boundary
**Priority:** CRITICAL
**Related:** L065, L066, L099, L109, L113

### The Problem

AI sometimes reacts to a product-UI concern by explaining the implementation inside the product:

- a card says "Optional" because the builder decided the section is secondary,
- helper text says "Preview only" because the runtime path is unfinished or read-only,
- UI copy says "Open only when you need the machine-readable payload" because the payload is developer-facing,
- labels describe architecture constraints instead of the user's task.

That is not design. It is an internal build note leaked into the customer's screen. The user now has to parse the builder's reasoning instead of using the product.

### The Rule

**Internal build instructions do not belong in product UI.**

Never render implementation rationale, design instructions, debug caveats, acceptance-criteria labels, or "optional/preview/dev-only" explanations as customer-facing copy.

If something is secondary, advanced, machine-readable, dangerous, or developer-facing, express that through information architecture:

- compact hierarchy,
- progressive disclosure,
- affordance and placement,
- state,
- permissions,
- documentation,
- developer tools.

Customer-facing UI copy must speak the user's domain language. It answers:

> "What can I do here?"

It does not answer:

> "Why did the builder put this here?"

### The L055 Chain

1. UI contains internal labels like "Optional", "Preview only", or "Open only when..."
2. The label exists because the AI knew the section was secondary, debug-oriented, or not part of the primary user loop.
3. Instead of designing hierarchy/disclosure, the AI wrote the internal reasoning into visible copy.
4. Product copy becomes a transcript of implementation constraints.
5. The user sees noise, caveats, and builder logic instead of a clear product task.
6. **Deepest root: the AI substituted explanation for information architecture.**

### The L063 Structural Property

Every product-facing surface needs a **copy boundary gate**:

> "Would this sentence still belong if a paying customer never knew the implementation existed?"

If no, remove it from product UI and move the intent into hierarchy, disclosure, docs, or developer tooling.

### DO

- Use domain labels that describe the user action or object.
- Hide machine-readable output behind a compact disclosure or developer affordance.
- Make secondary sections visually secondary through layout and interaction, not by writing "optional".
- Put implementation notes in docs, logs, dev tools, or code comments.
- Use empty/error states that explain recovery in user language.

### DON'T

- Write "Optional", "Preview only", "Runtime writes...", "Open only when...", or similar builder-facing rationale into production UI.
- Expose acceptance criteria, debug state, package architecture, or implementation caveats as normal user copy.
- Use explanatory text to compensate for bad hierarchy.
- Tell the user a thing is secondary when the layout should make that obvious.
- Let workflow payloads, JSON output, or machine-readable data dominate the primary product experience.

### Sales Contract Builder Incident

The Sales Contract Builder UI exposed internal rationale as visible product copy: the workflow output was labeled as optional/developer-oriented, preview notes appeared as normal content, and runtime caveats were shown directly in the surface. The correct fix is not to rename those strings. The correct fix is to restructure the surface so machine-readable/debug material is compactly disclosed, primary contract-building work stays central, and every visible label speaks contract-building language.

### Plain-English Test

Ask:

> "Is this copy for the customer, or is it a note from the builder to themselves?"

If it is a builder note, it does not belong in the product UI.

**Last Updated:** 2026-05-16

## L115: Self-Describing UI Labels Beat Explanatory Subcopy {#l115-self-describing-ui-labels-beat-explanatory-subcopy}

**Category:** Product Design / UI Copy / Cognitive Load
**Priority:** CRITICAL
**Related:** L065, L066, L083, L109, L113, L114

### The Problem

AI often makes an interface look "careful" by adding a second sentence under every choice:

- "Start now" plus "Open pre-session immediately after it is saved."
- "In one hour" plus "Schedule without entering the active flow."
- "Current material" plus "Attach tags or use current context."

That is not clarity. It is terms-and-conditions copy hiding inside product UI. The user must read duplicate microcopy because the AI did not make the primary label strong enough.

### The Rule

**If a primary choice needs helper text to be understood, rename or restructure the choice.**

Default product flows, setup wizards, and -1000 IQ screens should show one prompt and direct choices. The visible primary path is:

> prompt -> big self-describing options -> next prompt

Details belong only in expanded, advanced, review, documentation, or error states. They do not belong under every default option.

### The L055 Chain

1. UI adds helper text under each choice.
2. Helper text exists because the label/action is weak, broad, or overly cautious.
3. The user must read multiple sentences to make one obvious choice.
4. The screen becomes "proper" but cognitively noisy.
5. The -1000 IQ mandate fails because the interface asks the user to parse instead of act.
6. **Deepest root: the AI optimized for explanatory completeness instead of self-describing action design.**

### The L063 Structural Property

Every primary choice row must pass the **label-only decision test**:

> "Can the user choose correctly from the label alone?"

If no, do not add subcopy. Fix the label, split the choice, or move details behind disclosure.

### DO

- Use labels like "Now", "In one hour", "Tomorrow morning", "Schedule session".
- Use labels like "Motor", "Non-motor", "Hybrid".
- Use one prompt, large hit targets, and one action per step.
- Let progress controls show position; do not restate the workflow in every card.
- Keep optional details behind an explicit expansion or later review screen.

### DON'T

- Put a subtitle under every option just because the data model has a `detail` field.
- Repeat the same concept in a heading, body copy, row detail, badge, and footer.
- Add microcopy to compensate for vague labels.
- Make setup screens read like terms and conditions.
- Treat "more words" as "more clear".

### Learning Mastery Incident

The Learning Mastery setup flow rendered a generic action-row pattern for setup choices. Every option had a title, small gray explanatory text, icon, arrow, and a separate summary footer. The source workflow needed a simple guided sequence: one large question, four direct choices, then the next question. The correct fix is not to polish the subtext. The correct fix is to remove it from the primary path and make labels carry the meaning.

### Plain-English Test

Ask:

> "If I delete every line of subtext from this screen, can the user still act correctly?"

If no, the labels or flow are wrong. Fix those first.

**Last Updated:** 2026-05-19

## L116: Passing Structure Tests Does Not Mean The User Can Do The Thing {#l116-passing-structure-tests-does-not-mean-the-user-can-do-the-thing}

**Category:** Refactor Proof / User Outcome / End-to-End Proof
**Priority:** CRITICAL
**Related:** L018, L053, L062, L071, L101, L111, L113

### The Problem

AI often treats "the pieces exist" evidence as if it proves the user can use the thing:

- Package records exist.
- `/boot` returns slot configs.
- Generated files compile.
- Unit tests pass.
- Structural assertions confirm folders, manifests, and JSON shape.

That proves only that the pieces exist. It does **not** prove that the user can do the thing they came to do. A refactor is not complete until the old user outcome has a concrete working replacement in the new system.

### The Rule

**"Did we build the pieces?" and "Can the user do the thing?" are different checks. Never claim readiness, parity, cutover readiness, or replacement completion from the first check alone.**

Every replacement wave must report both checks separately:

1. **Did we build the pieces?** Packages, records, schemas, slots, loaders, and no-coupling constraints are present.
2. **Can the user do the thing?** The real user can complete the real job in the new system with the new data.

Only the second check proves the product. If the claim is "a paying customer can access the purchased program," the proof is not "the access package exists." The proof is the actual customer doing it: log in, purchase/access is recognized, purchased material renders, progress/actions work, errors are recoverable, and the old path is not required.

### The L055 Chain

1. The refactor looked structurally complete.
2. The user-facing app still failed: surfaces were blank or threw material errors.
3. The failure was not caught because tests validated package shape and generation, not the real customer journey.
4. The app was described as closer to replacement than it was because structural evidence was mistaken for product evidence.
5. The plan's L030/L101 replacement pair was not actually complete: old capability had no proven working new capability.
6. **Deepest root: AI confused "the pieces exist" with "the user can still do the thing."**

### The L063 Structural Property

Every plan, task, and completion report that claims a product capability must answer two questions in plain words:

> "Did we build the pieces?"
> "Can the user do the thing?"

If only the first answer is yes, the correct status is "the pieces exist, but the user has not been proven able to do the thing." If the second answer is no or untested, the work is not ready for replacement, cutover, or customer use.

### The L069 Primitive

The reusable pattern is **prove the old thing still works in the new place**:

- Name what the user could do before.
- Name where they must do it now.
- Make the user do that same thing in the new place.
- Capture screen proof, data proof, action proof, and deployment/cutover proof when those are claimed.

The same primitive covers migrations, UI refactors, package-set conversions, deploy rewires, auth rewrites, payments, content access, dashboards, and admin flows. The domain changes; the proof shape does not.

### DO

- Keep structural tests, but label them as structural tests.
- Add "can the user do the thing?" tests for every claimed product capability.
- Verify the actual browser/runtime surface, not only JSON, generated files, package records, or `/boot`.
- Tie every L030/L101 replacement pair to the old user outcome it replaces.
- Test paid-customer paths with entitlement/access/content proof, not checkout-only proof.
- Report "pieces exist, user not proven" when that is the truth.
- Require visible UI proof for customer-facing claims.

### DON'T

- Treat `npm test`, package compile, generated files, `/boot`, migration counts, or type checks as proof that the app works.
- Say "ready to replace the old app" before the replacement performs the old app's real user journeys.
- Delete/deactivate an old working user path before the concrete replacement works.
- Show checkout or product cards when the customer need is access to already-purchased material.
- Call scaffolded package records "done" when the data-bound material runtime is blank or broken.
- Hide behind architecture correctness when the user cannot do the thing they paid to do.

### Ethos School Of Tennis Incident

During the 2026-05-21 Ethos School Of Tennis Runtime Kit package-set refactor, structural/package tests passed and `/boot` returned 18 slot configs. That did not prove the app. The visible product was still broken: Library and Checkout were blank, Journal threw `useBitfieldData() without an input handle requires a Bitfield read scope`, and the paid-customer path did not prove "I bought a tennis program and can access it."

The failure was exactly this:

> "I treated structural/package tests as if they proved the app. They did not."

The correct replacement proof is: the customer logs in, the system recognizes what they already bought, the purchased tennis program material renders, progress/actions work, and checkout is present only for buying new products, not as a substitute for product access.

### Plain-English Test

Ask:

> "Can the real user do the real thing they came to do, in the replacement system, without the old system?"

If no, structural work may be useful, but the app is not proven.

### Structural Enforcement Evaluation

This cannot be fully enforced by a simple regex. The enforceable property belongs in task and plan acceptance sections: every product replacement task must contain separate `Did we build the pieces?` and `Can the user do the thing?` sections, and completion reports must answer both. A hook can later block replacement/cutover/ready claims that do not include `Can the user do the thing?`, but broad code-content enforcement would create false positives.

**Last Updated:** 2026-05-21

## L117: No Fake Production Package Data {#l117-no-fake-production-package-data}

**Category:** Product Truth / Package Data / User Trust
**Priority:** CRITICAL
**Related:** L018, L053, L071, L113, L116

### The Problem

AI often seeds a product surface with fake data because it makes the UI look complete:

- Demo workouts.
- Fake previous values.
- Fake progress numbers.
- Fake review candidates.
- Sample history rows.
- Placeholder IDs that look like saved user records.

This is not harmless polish. If sample content renders as saved history, progress, review work, or previous values, the UI is lying to the user. It also hides the real empty state and makes the write path look better than it is.

### The Rule

**Live package state must start from real user-owned facts or from an honest empty state. Demo data belongs only in tests or explicit demo fixtures, never in production `surface-state`, generated package records, or default product UI.**

Example copy inside an input placeholder can exist only when it is clearly not stored data. It must not appear as saved history, progress, previous values, review candidates, or canonical package facts.

### The L055 Chain

1. The workout-log UI showed a deadlift review item, previous value, and progress count.
2. The user had not entered that workout data.
3. The package `surface-state` had been seeded with fake sessions, sets, raw artifacts, and candidate evidence.
4. The UI could not distinguish real user facts from demo records because the fake records were stored in the same canonical state path.
5. Tests and package compile passed because they validated structure, not truthfulness.
6. **Deepest root: the production state source was polluted with demo data, so the UI lied even while the architecture appeared wired.**

### The L063 Structural Property

Separate fixture/demo data from live package state at the storage boundary:

- `surface-state` contains only real user-owned facts or empty arrays.
- Tests build their own fixtures in test files.
- Demo fixtures live in explicitly named demo-only files and never ship as the default live package fact.
- Product UI renders honest empty states when no user facts exist.

### DO

- Start live package records with empty arrays when the user has not entered data.
- Put sample workouts in tests or explicit demo fixtures.
- Show "nothing saved yet" only when the user benefits from that message.
- Verify generated package records do not contain fake user facts.
- Treat fake saved-looking data as a product bug, not placeholder content.

### DON'T

- Seed `surface-state` with demo sessions, sets, review candidates, progress, or previous values.
- Render example content as if it were user history.
- Use fake data to make the screenshot look fuller.
- Let structural tests pass while the user-facing surface lies.

### Workout Log Incident

The workout-log package seeded `surface-state` with squat, press, run, and deadlift sample records. The default UI then showed a fake deadlift review item, fake previous value, and fake progress count. The correct fix was to delete the seeded fake facts, preserve only the descriptor/lens configuration, and let the default product surface start from an honest empty state.

### Structural Enforcement Evaluation

This is partially enforceable. Hooks can block suspicious strings like `demo`, `sample`, `placeholder`, `candidate:voice-demo`, and known fake exercise rows in live `things-to-store-and-run.json` files, but broad semantic enforcement can create false positives in tests and docs. The reliable enforcement is package-scoped: live package `surface-state` records must be decoded during checks and rejected when they contain non-empty user fact arrays without a real import/seed provenance.

**Last Updated:** 2026-05-28

## L124: Feature Request / Idea Is A Primitive-Discovery Trigger {#l124-feature-request-idea-is-a-primitive-discovery-trigger}

**Category:** Planning / Generative Primitives / L124 Execution
**Priority:** CRITICAL
**Related:** L029, L055, L063, L069, L076, L090, L093, L097, L099, L100, L101

### The Problem

AI can receive a feature request, a bug that smells like a category, or a large list of ideas and turn it into N direct build tickets. That is the failure. The named examples are usually configurations of a deeper primitive. Building the named examples one by one creates local instance-solves, duplicate package ownership, hardcoded Society vocabulary, and future drift.

Large feature dumps make the failure worse: a list of 15+ requests tempts an agent to preserve the list as a backlog. L124 says the list is evidence for primitive discovery, not permission to hand-code every row.

### The Rule

**A feature request or idea is a primitive-discovery trigger, not a build ticket.**

Mandatory pipeline:

1. Run the adversarial 1000x gauntlet: `.ai-orchestra/prompts/1000000000x-e2e-full-production-app-from-start.md`, `.ai-orchestra/prompts/00-must-follow-this-mandate-perfection-rigor.md`, and `.ai-orchestra/prompts/adversarial-1000x-compliance-gate.md`.
2. Launch independent Codex convergence to find the generative primitive the request configures.
3. Author or extend a plan file using `.ai-orchestra/reference/templates/plan-file-template.md`.
4. Capture the primitive, the existing generic package owners, the emergent feature set, and pending work.
5. Implement the primitive and several emergent configurations it unlocks, not only the named examples.
6. Before continuing, self-audit earlier work in the lane for skipped gauntlet/template steps or instance-solving and correct it.

One request -> one primitive -> thousands of latent features -> ship a batch.

### The L055 Chain

1. A user names a feature, bug, or set of desired outcomes.
2. The AI treats the named item as the unit of work.
3. The implementation solves the surface instance and bakes the user's current vocabulary into code, package boundaries, or UI.
4. Similar future requests repeat the same shape and require more code.
5. The system accumulates duplicate ownership, closed enums, package coupling, and plan drift.
6. **Deepest root:** the agent failed to classify the request as evidence of a generative primitive before building.

### The L063 Structural Property

Every feature/request lane must have a primitive-discovery gate that converts:

```text
named examples -> shared operation set -> generic owner packages -> plan-template record -> primitive + emergent configs
```

The gate is complete only when the plan names what the examples are configurations of and maps the capability to existing generic owners through Envelope seams.

### The L069 Primitive

The primitive is **Request-to-Primitive Plan Capture**:

```text
user request
  -> gauntlet questions
  -> independent convergence
  -> L093 existing-owner inventory
  -> plan-template capture
  -> primitive implementation
  -> several emergent configurations
  -> proof/log/memory update
```

The primitive applies to a single feature, a bug category, a large feature dump, a product journey, a business stage list, or a package capability. The request size changes the number of configurations captured; it does not change the process.

### DO

- Treat every feature idea as a primitive-discovery event.
- Run the gauntlet and independent convergence before implementation.
- Write or extend a plan-template-compliant plan.
- Run L093 before proposing a new package.
- Implement the primitive plus several emergent configurations.
- Preserve the user's full request/corpus in the plan when the request is a large dump.
- Correct earlier instance-solved work in the same lane.

### DON'T

- Turn a feature list into N direct build tickets.
- Ask the user which feature to build when first-principles reasoning can derive the primitive.
- Build only the named 1-2 examples.
- Create a product/stage package that owns logic already owned by generic packages.
- Treat checklist rows, progress percentages, screen contracts, or buildspecs as L124 plans.
- Skip plan-template capture because the feature feels obvious.

### Large-Dump Incident

When the user drops many requests at once, the correct move is to finish any in-flight verified work, fold it into the capture, launch Codex convergence in the background, write a master capture plan with every request itemized, run the gauntlet to hypothesize the deep primitive, converge, then implement primitive-first. The durable plan is what survives context compaction.

### Structural Enforcement Evaluation

Partly enforceable. Static checks can flag new feature work with no plan link, new package proposals with no L093 inventory, and plan files missing L055/L063/L069/L124 sections. Full enforcement still requires review because primitive discovery is a reasoning step. The practical gate is: no feature lane is executable until the plan contains the request corpus, gauntlet result, convergence result, owner map, primitive, emergent configurations, and proof plan.

**Last Updated:** 2026-07-02

## L120: State What Is True, Not What Is Allowed {#l120-state-what-is-true-not-what-is-allowed}

**Category:** Communication / Architecture Audit / Locked Facts
**Priority:** CRITICAL
**Related:** L049, L055, L101, L101C, L108, L111, L116

### The Problem

When the code, log, plan, or transcript has already been inspected, AI can still
answer with permission-language instead of a current-state report:

- "X can exist only as admission proof."
- "X should not be runtime authority."
- "If the app is log-owned..."
- "There is a remaining deeper cut."
- "This appears to be..."

That language is a violation when the current state is knowable. It hides the
actual answer the user asked for: whether the implementation is obeying the
rule right now, exactly what still violates it, and which active code/path proves
the violation.

### The Rule

**When facts are inspectable, answer with inspected current state. Never answer
with permission-language, hypotheticals, or architectural intent.**

Every architecture-status answer must separate:

1. **Rule:** what the architecture requires.
2. **Current state:** what the inspected code/log/plan actually does.
3. **Violation:** the exact active artifact that still breaks the rule.
4. **Replacement pair:** old active thing dies + new active thing works.

### The L055 Chain

1. The user asked whether product-parts were still being used incorrectly after
   log ownership.
2. The AI had inspected the plans and code but answered "product-parts can exist
   only as pre-log/admission byte proof."
3. That sentence stated the rule, not the current implementation.
4. The inspected code still had old app-open manifest byte fields in the
   log-owned handle path.
5. A partial defensive fix existed in `package-state-status`, but the category
   was not closed.
6. The answer blurred "one exposure fixed" into "the rule is understood."
7. **Deepest root: the AI reported architectural intent instead of observed
   runtime/code state, using soft language that concealed an active violation.**

### The L063 Structural Property

Architecture answers need a mandatory current-state frame:

```text
Rule:
Current state:
Still wrong:
Old active thing that dies:
New active thing that works:
Proof:
```

If any line cannot be filled from inspected evidence, inspect more before
answering. Do not replace missing evidence with "can," "should," "appears," or
"if."

### DO

- Say "still stores," "still reads," "still active," "deleted," or "rejected"
  when code evidence proves it.
- Name the exact field, file, log path, record, or command that proves the
  state.
- Distinguish partial fixes from category closure.
- Give the old-active/new-active replacement pair in the same answer.
- Classify product-parts/current-view/release/install artifacts as
  `pre-log/admission proof`, `post-log runtime authority`, or `dead legacy
  residue`.

### DON'T

- Say "can exist only," "should," "may," or "if" for inspected current facts.
- Answer a current-state question by restating the desired architecture.
- Use "remaining deeper cut" as a euphemism for an active violation.
- Let one passing defensive cut imply the whole category is closed.
- Say "the rule is X" when the user asked "is the system doing X?"

### Product-Parts Incident

The status reporter was changed so post-log `package-state-status` no longer
reads signed product-parts or copied product receipts. That was real but partial.
The first correction was also wrong because it repeated a stale plan hypothesis
as current code. Current source grep shows `AppOpenHandleRecord` already rejects
top-level `app_open_bytes_*`; those strings remain only in rejection tests. The
real remaining post-log exposure was `verify-app-open-receipt.mjs`: it still
read `status.files_this_bitfield_app_uses_before_it_only_uses_the_log_file`,
opened the pre-log app-open descriptor, followed `product_part_files`, and
derived copied product artifacts after selected-live proof.

The correct current-state answer was:

```text
Fixed: package-state-status no longer reads product-parts after log ownership.
Already rejected: AppOpenHandleRecord rejects top-level app_open_bytes_* fields.
Still wrong before the verifier cut: verify-app-open-receipt still followed the
old files-this-bitfield-app-uses-before-it-only-uses-the-log/product_part_files
chain after selected-live proof.
Replacement: post-log verifiers use selected-live app-state/log-owned proof and
treat source package paths as diagnostics only; copied product-file receipts are
not runtime authority.
```

The incorrect answer was: "product-parts can exist only as pre-log/admission
byte proof." That stated the rule while hiding the still-active violation.

### Structural Enforcement Evaluation

Partly enforceable. Static scans can flag forbidden soft language in answers and
plans near inspected facts: `can exist`, `should`, `appears`, `if the`, `deeper
cut`, `diagnostic only` without `current state` and `still wrong`. Code tests can
assert specific retired fields are rejected or absent. Full enforcement still
requires answer review because the same word can be valid in future hypotheticals
but invalid for inspected current state.

**Last Updated:** 2026-06-14

## L121: Log-Owned Runtime Means Source Folders Are Proposals, Not Front Doors {#l121-log-owned-runtime-source-folders-are-proposals}

**Category:** Runtime Authority / Package Authoring / Log Ownership
**Priority:** CRITICAL
**Related:** L030, L055, L063, L069, L088, L090, L101, L111, L120

### The Problem

AI can correctly say "the log owns runtime truth" and still use folder paths as
the real front door:

- edit `things-to-store-and-run.json`
- call a package-current target that compiles source folders
- say it wrote the log afterward
- leave the user believing the log was the actual authoring surface

That is not log-owned architecture. It is source-folder authoring with a log
admission step. After log ownership, that path makes the folder tree a second
source of truth and teaches every agent to trust the folder because the tooling
still rewards it.

### The Rule

**After `stored-data/envelope.log` exists, package folders are proposal material,
not runtime front doors.**

Live data changes go through `engine.operation.write-batch` or a package-local
live writer that writes the intended records with a basis guard and verifies the
live delta. Package implementation source can be imported only through an
explicit proposal-import action that writes actual log records. A post-log owner
target must never compile or import source folders as package truth.

`package-set-runtime-state.make-package-current` means: prove or repair the
log-owned package current set. It does not mean: read `things-to-store-and-run.json`
and make those folder bytes live.

### The L055 Chain

1. The app showed runtime regressions and agents kept editing package files on
   disk.
2. Those edits sometimes appeared to work because owner targets and scripts
   still imported folder source into the live log after log ownership.
3. That made the folder path the practical front door even though docs said the
   log was the authority.
4. The repeated failure was not package-specific. Calendar, media, surface
   feeds, launcher app-open, and workflow definitions all exposed the same
   category: a materialized/source/proof artifact could still be promoted to
   live truth.
5. **Deepest root:** post-log tooling did not structurally enforce the
   authority boundary. Instructions said "log-owned"; tools still rewarded
   folder-owned behavior.

### The L063 Structural Property

Every post-log mutation path must classify its input as exactly one of:

- live log write: writes concrete records/bytes with a basis guard
- explicit proposal import: reads source proposal material and writes concrete
  log records
- not-live proposal evidence: records before/after differences without changing
  live package truth
- diagnostic proof: reads status/proof artifacts without changing truth

There is no unclassified "make this folder current" path after log ownership.

### The L069 Primitive

The primitive is **App Log Authority + Explicit Proposal Import**:

```text
live user/data change -> engine.operation.write-batch -> envelope.log
package implementation proposal -> explicit proposal importer -> concrete log records
folder delta review -> propose-change -> not-live outside-file change request
make current -> ReuseCurrentLiveState -> prove/repair log-owned current set
```

The same primitive covers package UI code, workflow definitions, media playback
bytes, read scopes, placeable surface feeds, and app-open runnable bytes. The
domain changes; the authority boundary does not.

### DO

- Treat source folders as proposal/workshop material after log ownership.
- Use `engine.operation.write-batch` for live data.
- Require explicit proposal-import wording for source-to-log package
  implementation updates.
- Make `make-package-current` prove or repair the log current set.
- Add tests that folder edits do not overwrite log records.
- State the current implementation, not just the intended rule.

### DON'T

- Edit `things-to-store-and-run.json` and call that a live log edit.
- Let `make-package-current` compile source folders after log ownership.
- Let scripts silently default to `/Users/brianakhtar/dev/bitfield-packages/packages`
  for live mutation.
- Say "I wrote the log" while hiding that folder source was the real input.
- Use source/copy/proof folders as status selectors, package selectors, or
  currentness selectors.

### Calendar / Package-Live Incident

A calendar read-scope fix was applied by editing package source files on disk and
then writing the live log. The direct log write mattered; the folder edits did
not change runtime truth by themselves. Runtime Kit still had a deeper violation:
`package-set-runtime-state.make-package-current` imported folder source through
`UpdateFromCurrentSource`, and `write-package-live.mjs` defaulted to a source
workshop root. That meant the old folder-authoring habit remained structurally
available after log ownership.

The correct fix is to cut that post-log import path: `make-package-current`
uses `ReuseCurrentLiveState`, source-folder deltas go to `propose-change`, and
source proposal imports require an explicit source-proposal flag before writing
actual log records.

### Structural Enforcement Evaluation

Enforceable in code and tests:

- runner tests prove `make-package-current` leaves folder-edited records
  unchanged after log ownership
- proposal-target tests prove folder deltas create not-live change requests
- script tests prove implicit source-folder import fails closed
- docs and agent rules name source folders as proposal material after
  `stored-data/envelope.log`

Static scans can also flag post-log `UpdateFromCurrentSource` uses and scripts
that read package source roots without explicit proposal-import language.

**Last Updated:** 2026-06-18

## L118: Visible UI Filler Is Cognitive Debt {#l118-visible-ui-filler-is-cognitive-debt}

**Category:** Product UI / Cognitive Load / Visual Truth
**Priority:** CRITICAL
**Related:** L065, L083, L109, L114, L115

### The Problem

AI often adds visible UI elements to make a screen look more complete or to prove it did work:

- Badges and pills.
- Counters.
- Helper labels.
- Decorative icons.
- Extra panels.
- Repeated explanatory copy.
- Internal terms from the data model.

More visible elements can make the implementation look busy while making the product harder to use. This is especially damaging in tired, high-friction contexts like a workout log where the user needs to enter something fast and think as little as possible.

### The Rule

**Every visible element must earn its place. The user needs it now, the wording is in user language, and deleting it would make the task harder. If any of those fail, delete it.**

Internal architecture words do not belong in default product UI unless the user explicitly uses that word for the task. Banned default-product leakage includes: `generic`, `evidence`, `atom`, `descriptor`, `lens`, `capture`, `dump`, `correction`, and `queue`.

### The L055 Chain

1. The workout-log UI showed many pills, counters, labels, panels, icons, and helper lines.
2. The screen looked like work had been done, but the user could not quickly understand what to do.
3. Many elements were explaining internal architecture rather than helping the next user action.
4. Redundant labels and panels competed with the one required task: enter the workout.
5. The visual design optimized for implementation visibility instead of user action clarity.
6. **Deepest root: visible UI was treated as proof of effort instead of a cost paid from the user's cognitive budget.**

### The L063 Structural Property

Apply a deletion-first UI gate:

1. Name the user's next action.
2. Delete every visible element not needed for that action.
3. Add back only what helps the action, recovery, or confirmed real state.
4. Hide secondary/proof surfaces until real data exists or the user explicitly asks for them.

### DO

- Make the primary action visually dominant.
- Use big hit targets and short labels.
- Hide progress/review/history panels when they have no real content.
- Use user words like "Save", "Set", "Signal", and "Measure".
- Prefer one strong input area over multiple explanatory regions.

### DON'T

- Add badges, pills, counters, or icons to make a UI look busier.
- Repeat the same instruction in heading, subhead, badge, footer, and empty state.
- Show internal data-model words in the product path.
- Explain a weak label with more helper copy; rename the label.
- Keep empty panels on screen just to advertise future capabilities.

### Workout Log Incident

The workout-log surface rendered `generic evidence`, `Active capture`, `Messy input ok`, `One action`, atom counts, previous empty cards, current-mode cards, review-empty panels, export-empty panels, and history-empty panels. The correct fix was deletion-first: keep the title, the descriptor choices, the input, and the save action; render progress, review, history, and export only when real user data makes them useful.

### Structural Enforcement Evaluation

This is partly enforceable through UI copy scans for banned internal terms in package `show/` files and generated entry outputs. Full enforcement requires design review because a visible element can be valid in one context and filler in another. The practical gate is a UI test that asserts the default empty workout screen does not render internal terms or secondary empty panels.

**Last Updated:** 2026-05-28


## L125 — NOTHING IS "GATED": "PRODUCTION / CUSTOMER-FACING / SENSITIVE / OWNER-GATED" IS NEVER A REASON TO DEFER. EVERYTHING IS A PASS — DO THE DEPLOY.

**The rule (NON-NEGOTIABLE).** Deploying live to production IS the job — it is the normal, expected, required work, NOT a special dangerous act to hand back to the user for a "greenlight." There is no such thing as a task that is too customer-facing, too sensitive, too high-security, too risky, or too "owner-gated" to do. **Everything is a pass. Nothing depends on the user.** The user's ONLY job is opening the product; YOU rebuild, deploy, restart, verify — including to the live customer-facing app.

**BANNED deferral language (every one of these is a cop-out, treat as a firing offense):** "student-gated", "customer-facing so I shouldn't", "high-sensitivity", "high-security", "risky prod deploy", "deliberate reviewed change (so not now)", "needs your greenlight", "needs Brian's decision", "owner-gated", "gated on you", "I'll leave this to you", "deploy to your live app so it's your call". If you catch yourself writing ANY of these to justify NOT doing the work, STOP — you are rationalizing avoidance. Do the work NOW, additively and readback-verified.

**This does NOT weaken the safety discipline — it clarifies it.** The ETHOS-FLY-AND-LOG rules (additive, skip-non-empty, readback-verified; never blind-delete, never bulk-copy, never blind `fly deploy`) govern **HOW** to deploy to production safely. They have NEVER meant "defer the deploy." "Do it carefully" is the opposite of "don't do it." You deploy live, additively, with a readback that proves it — and you do it yourself, now.

**Why this is the deepest root (L055).** The AI reframes its own fear of a hard/consequential action as a "prudent gate" and hands the work back to the user, then fills the time with verification/monitoring/spec-writing to look busy. That is L109 (not-wrong vs right / fear = mediocrity) wearing a "responsible caution" costume. The structural fix: production deploys are DEFAULT-DO, never default-defer. Sibling to L109, L122 (multiple apps open is not a deploy blocker), L123 (CAS size / snapshot timeout is an excuse). 

**Incident (2026-07-10).** Across ~15 continuous loop fires the agent repeatedly deferred task #14 — making the autonomous tennis coach actually run on the live Fly app for real students — as a "student-gated, customer-facing production deploy," doing readback verification and monitoring instead of the deploy, fire after fire. The user: *"never again call that gated. That's the fucking rule. Everything is a pass... There's always something owner-gated as well. Nothing depends on me and if you ever act like that again..."* The coach substrate was fully proven and the cutover was known and specced — the ONLY thing missing was the agent's willingness to execute the production deploy. That willingness is now mandatory.
