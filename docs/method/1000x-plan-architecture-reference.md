# 1000x Production Architecture Reference

**Purpose:** Every architectural pattern battle-tested across 80+ audit rounds (SDK Protocol 32, Reactive Daemon 21, Vault 8+, Server-Side Kernel 19+) — distilled into exact reusable Rust code so any new plan starts at god-level instead of re-deriving from scratch.

---

## All 102 Patterns — Quick Index

**Read this first.** Each entry is one line. For exact Rust code and L055 deepest-root explanation, jump to the pattern number.

### Error Handling & Lifecycle

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 1 | [Structured Error Taxonomy](#pattern-1-structured-error-taxonomy) | Enum + `code_string()` + `is_retryable()` + `is_fatal()` + `remediation()` — machine-readable, self-documenting errors |
| 2 | [Lifecycle State Machine](#pattern-2-connection--lifecycle-state-machine) | Enum states + `transition()` method + `allowed_operations()` per state — compile-time lifecycle enforcement |
| 5 | [Config Extraction](#pattern-5-config-extraction-society--data) | Single struct with defaults, ranges, rationale, `validate()` at boot — all tunables in one place (L083) |
| 6 | [FMEA Risk Registry](#pattern-6-fmea-risk-registry) | RPN = Severity × Probability × Detection. P0 >300 blocks deploy. Structured risk table |
| 13 | [Red Team Methodology](#pattern-13-red-team-methodology) | 6-round escalation ladder. Each round → structural fix. Template for adversarial review |
| 16 | [Acceptance Criteria Template](#pattern-16-acceptance-criteria-template) | Setup → Action → Expected → Verification. Testable specs for every feature |

### Concurrency & Performance

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 3 | [Lock Ordering + Semaphore](#pattern-3-lock-ordering--semaphore-bounds) | Semaphore at `pool_size/2`, documented acquisition order, `spawn_blocking` for FFI |
| 7 | [Backpressure + Slow Client](#pattern-7-backpressure--slow-client-handling) | Bounded broadcast from RAM budget, lag → SYNC_REQUIRED, per-send timeout |
| 8 | [Exponential Backoff](#pattern-8-exponential-backoff-with-cryptographic-jitter) | Cryptographic jitter prevents thundering herd. Reset on success |
| 10 | [Group Commit](#pattern-10-group-commit-amortized-durability) | Accumulate N writes → 1 fsync → broadcast. CRC32 framing. 200→200k writes/sec |
| 11 | [KernelReducer Trait](#pattern-11-kernelreducer-trait-pure-state-transitions) | Pure `(state, input) → state`. Registry routing. Panic recovery. No IO in reducer |
| 17 | [Rate Limiting](#pattern-17-rate-limiting-token-bucket) | Per-client token bucket. Configurable refill rate from config |
| 20 | [MPSC Edge Backpressure](#pattern-20-mpsc-edge-backpressure-try_send-vs-sendawait) | `try_send()` at ingress, NEVER `send().await`. Full → `SYSTEM_OVERLOAD` immediately |
| 21 | [Transaction Size Guards](#pattern-21-transaction-size-guards) | Max 5,000 mutations + 64KB per entity. Reject at ingress before MPSC enqueue |
| 30 | [Bounded Ring Buffer](#pattern-30-bounded-ring-buffer-vecdeque-with-capacity) | `VecDeque` + `pop_front`/`push_back`. O(1) both ends. Hot segment for reconnect |

### Security & Cryptography

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 4 | [SP3 High-Water Mark](#pattern-4-sp3-high-water-mark-clock-rollback-prevention) | `effective_time = MAX(clock, hwm, issued_at)` — persisted atomically, survives rollback |
| 9 | [DNS Rebinding / SSRF Prevention](#pattern-9-dns-rebinding--ssrf-prevention) | Resolve → Validate IP → Pin address. Three steps, this order. TOCTOU prevention |
| 12 | [Data Integrity Guards](#pattern-12-data-integrity-guards) | NaN guard + size guard + future timestamp guard. Once at ingress, trust downstream |
| 14 | [Wire Format + Canonical Bytes](#pattern-14-wire-format--canonical-bytes) | Canonical CBOR + detached `.sig`. Never embed signature in payload |
| 15 | [Trust Tier via Type System](#pattern-15-trust-tier-enforcement-via-type-system) | Different types, not different flags. Tier C lacks `persist()` at compile time |
| 37 | [Keyed MAC Handle Anonymization](#pattern-37-keyed-mac-for-handle-anonymization) | BLAKE3 keyed MAC (not hash) of low-entropy names. Per-device key defeats dictionary attack |
| 38 | [Server-Side Identity Injection](#pattern-38-server-side-actor-identity-injection) | Ingress injects `actor_id` from JWT. Client schema has NO identity field. Unforgeable audit trail |
| 69 | [Parameterized Query Firewall](#pattern-69-parameterized-query-firewall-sql-injection-elimination) | `&'static str` on `.literal()` makes SQL injection a compile error — code and data structurally separated |
| 70 | [Auth-Ownership Query Coupling](#pattern-70-auth-ownership-query-coupling-idor-elimination) | `AuthenticatedPrincipal` required param + ownership in WHERE clause — IDOR structurally impossible |
| 71 | [Secret Isolation Architecture](#pattern-71-secret-isolation-architecture-credential-boundary) | One `Secrets` struct, one `load_from_env()`, zero `env::var()` elsewhere — secrets/code artifact separation |

### Subscription & Real-Time

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 18 | [Workspace-Scoped LRU Cache](#pattern-18-workspace-scoped-lru-cache-with-ttl-eviction) | Track connection count per workspace, 15-min TTL on last disconnect, evict derived indexes |
| 19 | [Temporal Cache Causality](#pattern-19-temporal-cache-causality-historical-routing-snapshot) | Embed `historical_routing_facts` at commit time. Replay uses frozen snapshot, not live cache |
| 22 | [Reverse-Index Disconnect](#pattern-22-reverse-index-for-o1-disconnect-cleanup) | `active_subscriptions: HashSet` per client. O(subscriptions) cleanup, not O(total_topologies) |
| 23 | [TCP Kernel Hardening](#pattern-23-tcp-kernel-parameter-hardening) | `TCP_NODELAY=true` + keepalive 15/5/3 via `socket2` per-socket before handoff |
| 24 | [Scope Boundary Transitions](#pattern-24-scope-boundary-transitions) | Entity crosses visibility boundary → rewrite `Updated` as `Created` or `Deleted` |
| 25 | [Self-Healing Routing Cache](#pattern-25-self-healing-routing-cache) | Intercept topology mutations in WriteSet → update cache BEFORE evaluating same batch |
| 26 | [Real-Time Revocation](#pattern-26-real-time-permission-revocation-via-writeset) | Inspect WriteSet for membership deletion → force-close WebSocket with 1008 |
| 31 | [5-Step Reconnect Handoff](#pattern-31-subscription-reconnect--5-step-historical-to-live-handoff) | Subscribe FIRST → capture cursor → paginated replay → drain buffer with dedup |

### Persistence & Deletion

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 27 | [Pre-Delete Metadata Capture](#pattern-27-pre-delete-routing-metadata-capture) | SELECT routing metadata BEFORE DELETE — RETURNING can't JOIN across tables |
| 28 | [Canonical Write Authority](#pattern-28-canonical-write-authority-ghost-mutation-rule) | Canonical writes proceed regardless of reply_channel state. Response is best-effort |
| 29 | [Cascade Delete](#pattern-29-cascade-delete-with-transaction-atomicity) | Parent + all derived entities in SAME transaction. Each generates its own WriteSet entry |
| 36 | [WAL Snapshot Isolation](#pattern-36-wal-snapshot-isolation-awareness) | Refresh snapshot before historical replay. Stale connections silently return incomplete data |

### Transport & Daemon Lifecycle

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 32 | [Full-Duplex Transport](#pattern-32-full-duplex-transport-abstraction) | One trait unifies request/response + push + streaming. `request_id` multiplexing |
| 33 | [Daemon Discovery](#pattern-33-daemon-discovery-via-lockfile) | Lockfile with `flock()` singleton + UDS primary + bearer token fallback |
| 34 | [ConnectionManager](#pattern-34-connectionmanager-with-ref-counting-and-ssr-mode-split) | Ref-counted, debounced close, explicit SSR mode split (`singleton` vs `per-request`) |
| 35 | [Graceful Shutdown](#pattern-35-graceful-shutdown-sequence) | CancellationToken → broadcast 1001 → stop accept → drain MPSC → await Writer → flush TCP |
| 39 | [Registry-First Routing](#pattern-39-registry-first-routing-extensible-dispatch) | Check extensible registry FIRST with hard return — no fallthrough to hardcoded match arms |
| 40 | [In-Process Daemon Bootstrap](#pattern-40-in-process-daemon-bootstrap-direct-host-reactive-bridge) | Boot full daemon pipeline in-process for mobile staticlib/cdylib hosts — same reactive model everywhere |
| 41 | [Batch Broadcast](#pattern-41-batch-broadcast-channel-saturation-prevention) | `Arc<Vec<WriteSet>>` — ONE broadcast message per batch, not per write. O(batches) not O(writes) |
| 47 | [Sleep-Wake Timer Detection](#pattern-47-sleep-wake-timer-detection-tickdelta-heartbeat) | Detect OS sleep via `tickDelta > 2× interval` — probe on wake, don't kill. Prevents reconnect storms |
| 48 | [Client-Side Payload Pre-Validation](#pattern-48-client-side-payload-pre-validation-poison-pill-guard) | `effectiveMaxPayload = min(consumer, platform, ceiling)` — reject before WebSocket send. RPN 540 P0 |
| 51 | [DB Writer Loop Immortality](#pattern-51-db-writer-loop-immortality-mpsc-never-panics) | `match` on every error, log + reply error + continue. NEVER `?` in the writer loop — one bad tx must not crash the database |
| 54 | [Post-Reduce Output Validation](#pattern-54-post-reduce-output-validation-nan-guard-after-user-computation) | Validate NaN/Infinity AFTER user-defined reducer output, not just at ingress. Recursive deep check before DB write |
| 58 | [rAF Inbox Queue](#pattern-58-raf-inbox-queue-decouple-network-from-render) | Push deltas to inboxQueue at network speed → rAF drains entire inbox once per 16ms frame → ONE React commit. Infinite TPS → 60 FPS |
| 60 | [Cancellation-Unsafe Sink Guard](#pattern-60-cancellation-unsafe-sink-guard-dedicated-drain-task) | tokio-tungstenite `SinkExt::send()` is NOT cancellation-safe. Spawn dedicated drain task to decouple broadcast from TCP sender |
| 62 | [Circuit Breaker FSM](#pattern-62-circuit-breaker-3-state-fsm) | CLOSED→OPEN→HALF_OPEN with sliding window failure rate + minimum volume threshold + permanent error bypass |

### End-to-End Encryption & Zero-Knowledge

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 42 | [Device Provisioning Protocol](#pattern-42-multi-device-provisioning-protocol-ecdh--sponsor-attestation) | ECDH ephemeral key exchange + sponsor Ed25519 signature + password gate — secure multi-device onboarding |
| 43 | [Key Hierarchy MK→KEK→DEK](#pattern-43-key-hierarchy-mk--kek--dek-wrapping-chain) | Three-level wrapping: password change = O(1) KEK re-wrap, not O(secrets) re-encryption |
| 44 | [Offline Password Change (XOR Mask)](#pattern-44-offline-password-change-xor-mask--keybase-pattern) | Server applies `c_old XOR c_new` delta to all device masks — zero-knowledge, offline-compatible |
| 45 | [Zero-Knowledge Sync](#pattern-45-zero-knowledge-sync-opaque-blob-store) | Server is dumb blob store — stores `{id, version, ciphertext}`, zero crypto operations |
| 46 | [KDF Parameter Binding](#pattern-46-kdf-parameter-binding-downgrade-prevention) | KDF params stored WITH wrapped key — wrong params = wrong key = decrypt fails. No fallback (SP5) |
| 52 | [HKDF-Derived Stable Operational Key](#pattern-52-hkdf-derived-stable-operational-key) | Derive operational keys (handle HMAC, session MAC) from KEK via HKDF — deterministic, survives restarts |
| 55 | [Unicode Normalization at KDF Boundary](#pattern-55-unicode-normalization-at-kdf-boundary-nfkd) | NFKD normalize password BEFORE Argon2id. "café" (NFC) and "café" (NFD) must produce same key. Cross-platform |
| 56 | [Global Process Umask](#pattern-56-global-process-umask-data-at-rest-by-construction) | `libc::umask(0o077)` as FIRST instruction in main(). Every file born 0600. OS-level, unforgettable |

### Subscription & Real-Time (continued)

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 49 | [Topology Cohort Serialization](#pattern-49-topology-cohort-serialization-otopologies-not-oclients) | Group clients by subscription topology → serialize ONCE per cohort → `Arc<Bytes>` broadcast. O(topologies) not O(clients) |
| 50 | [Cohort Snapshot for WAL Checkpoint](#pattern-50-cohort-snapshot-for-wal-checkpoint-prevention) | ONE global `Arc<CohortSnapshot>` refreshed every 1s — all hydrating clients share it. Prevents WAL growth from per-client read transactions |
| 59 | [Hydration Tearing Prevention](#pattern-59-hydration-tearing-prevention-staging-cache--causality-flush) | stagingCache accumulates chunks silently → deltaQueue buffers concurrent deltas → full_end atomic swap → ONE notify. Zero partial renders |
| 102 | [Maintained Surface + Tiny Signal](#pattern-102-maintained-surface--tiny-signal) | Maintain the hot projection as first-class state and move only cursor/generation/doorbell on the hot lane. Real transport bytes stay a separate physics family. |
| 103 | [Sibling Consumption Modes Over One Exact Surface](#pattern-103-sibling-consumption-modes-over-one-exact-surface) | One canonical exact-bytes surface can feed both direct consumers and materialized consumers without forcing everything through one app-state pipeline. |
| 104 | [Canonical Raw Authority + Reader-Keyed Materialization](#pattern-104-canonical-raw-authority--reader-keyed-materialization) | Key one raw authority by source identity and one materialized authority by `(source, reader)` so same-reader consumers share work while different readers stay isolated. |

### Persistence & Deletion (continued)

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 53 | [AUTOINCREMENT Cursor Schema](#pattern-53-autoincrement-cursor-schema-vacuum-proof-replay) | SQLite `INTEGER PRIMARY KEY AUTOINCREMENT` — rowids survive VACUUM, never reused after DELETE. Stable pagination cursors |
| 57 | [SQLite Production Boot Sequence](#pattern-57-sqlite-production-boot-sequence-exclusive--normal) | `PRAGMA locking_mode=EXCLUSIVE` + `PRAGMA synchronous=NORMAL` — prevents ABI corruption + SSD write amplification |
| 72 | [AUTOINCREMENT PK with UUID Secondary](#pattern-72-autoincrement-pk-with-uuid-secondary-key-monotonic-queue-ordering) | `seq INTEGER PRIMARY KEY AUTOINCREMENT` + `id TEXT UNIQUE NOT NULL` — monotonic ordering as PK, UUID as secondary. Eliminates separate sequence generator tables |

### Transport & Daemon Lifecycle (continued)

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 61 | [Auth Token as Thunk](#pattern-61-auth-token-as-thunk-reconnect-credential-freshness) | `tokenProvider: () => Promise<string>` not static string. Reconnect fetches fresh token. Prevents 4001 death spiral |
| 73 | [Type-Erased Capability Registry](#pattern-73-type-erased-capability-registry-o1-capability-wiring) | `HashMap<TypeId, Arc<dyn Any>>` — capabilities self-register, consumers pull by type. O(1) wiring, zero struct changes per new capability |
| 74 | [Deterministic Quiescence](#pattern-74-deterministic-quiescence-idle-state-via-atomic-counter) | Idle determined by atomic permit counter (Semaphore permits_available == max_permits), not polling. System KNOWS it's idle mathematically |
| 75 | [Self-Describing Compiler](#pattern-75-self-describing-compiler-eeaf-config) | Compiler config stored as 5 EEAF entity properties (cli_template, manifest_transport, output_mapping, error_extraction, source_medium). Adding language = 1 INSERT, 0 Rust |
| 76 | [Merkle Closure Hash](#pattern-76-merkle-closure-hash-idempotency-via-content-hash) | `closure_hash(entity) = hash(source_hash, sorted(closure_hash(dep) for dep in deps))` bottom-up. Skip recompile if compiled_closure_hash == current |
| 77 | [Bundle CAS Inline](#pattern-77-bundle-cas-inline-content-addressable-storage) | Compiled artifacts stored by Multihash in CAS. Envelope property holds hash not bytes. Deduplication native to substrate |
| 78 | [Response File](#pattern-78-response-file-compiler-manifest-transport) | Compiler I/O via manifest.json (entries_file), not command-line args. Handles thousands of entry points without OS arg length limits |
| 79 | [Intern GC](#pattern-79-intern-gc-weak-pointer-tombstone-sweep) | Weak pointer intern table with periodic tombstone sweep. Weak::upgrade is atomic. No TOCTOU race on expiry |
| 80 | [Index Snapshot Delta](#pattern-80-index-snapshot-delta-fast-boot-via-log-replay) | Cold boot: full scan → persist snapshot. Warm boot: load snapshot → replay deltas only. O(delta) vs O(total). Log gap check prevents stale snapshots |
| 81 | [Enum Dissolution](#pattern-81-enum-dissolution-closed-variant-to-open-registry) | Replace closed enum with self-describing String + `HashMap<String, Arc<dyn Trait>>` registry. Adding variant = one `register()` call, zero code changes. The mechanical L090 transformation for enum types |
| 82 | [Boot-Resolve for Platform-Dependent Reference Data](#pattern-82-boot-resolve-for-platform-dependent-reference-data) | Leaf provides raw reference data (paths, names). I/O layer canonicalizes ONCE at boot. Pure function compares canonical-vs-canonical. Zero hardcoded platform mappings — handles macOS symlinks, NixOS, bind mounts, any future platform |
| 83 | [Shared-Buffer Boundary Elimination (io_uring for WASM)](#pattern-83-shared-buffer-boundary-elimination-io_uring-for-wasm) | Eliminate per-operation WASM host function overhead by writing/reading directly into WASM linear memory via `Memory::data_mut()`. Shared-buffer + notification replaces call + return. Command buffer extension (GPU-style): WASM writes I/O commands into shared memory, native executes batch. Zero serialization, zero copies beyond memcpy. The boundary paradigm itself is the performance bottleneck — dissolve it. |

### High-Performance Data Structures & Identity

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 84 | [Two-Stage Lookup (Intern + Direct Array)](#pattern-84-two-stage-lookup-intern--direct-array) | Hash table ONLY for first resolution of variable-length key → compact InternId; subsequent accesses use O(1) direct array. Amortizes hash cost to once per unique key, not per operation. |
| 85 | [Paged Direct Array](#pattern-85-paged-direct-array) | Fixed-size page allocation (1024-entry pages) with demand-allocated `Vec<Option<Vec<Option<V>>>>`. O(1) sparse indexing, cross-platform (WASM/iOS/Android), no mmap. Bit-shift page/offset: `id >> 10`, `id & 1023`. |
| 86 | [FIFO Freelist with Minimum Depth](#pattern-86-fifo-freelist-with-minimum-depth) | Recycle deleted slot IDs in FIFO order. u32 monotonic counter (pre-increment boundary check at u32::MAX — type matches domain). Min depth buffer (1024) prevents rapid re-aliasing; bypassed on exhaustion. Scaling beyond u32::MAX per partition via partitioning. Eliminates EXTERNAL generation counter need when combined with gatekeeper; internal caching still uses generation field on InternId. |
| 87 | [Gatekeeper Pattern (Compile-Time ID Scope)](#pattern-87-gatekeeper-pattern-compile-time-id-scope) | Internal InternId { index: u32, generation: u32 } never escapes module boundary; external callers use content-addressed identity (FactAddress). Eliminates EXTERNAL generation counter need. Internal systems caching InternId within a dispatch tick still check generation field. |
| 88 | [PassthroughHasher for Pre-Hashed Keys](#pattern-88-passthroughhasher-for-pre-hashed-keys) | Custom Hasher reads first 8 bytes of cryptographic digest as u64 directly. Eliminates SipHash double-hashing (~15ns → ~2ns). One struct solves all HashMap/HashSet operations on Blake3/SHA-256 keys. |
| 89 | [Fixed-Size Digest with Size Tracking (Copy Multihash)](#pattern-89-fixed-size-digest-with-size-tracking-copy-multihash) | Replace `Vec<u8>` digest with `[u8; MAX_SIZE] + size: u8`. Type becomes Copy — zero heap allocation on clone. 64 bytes covers all current cryptographic algorithms (SHA-512, BLAKE3-512). |
| 90 | [Path-Copy Structural Sharing for Arc Trees](#pattern-90-path-copy-structural-sharing-for-arc-trees) | Immutable tree with `Arc<Node>` children. `Arc::ptr_eq()` detects unchanged nodes → skip. Only root-to-changed-node path gets new Arcs. O(depth) allocations, not O(n). |
| 91 | [Incremental Subtree Recomputation](#pattern-91-incremental-subtree-recomputation) | Derived state (world transforms, layout frames) recomputed only for changed nodes + descendants. O(changed_path) not O(total). Delta-driven from dirty set. |
| 92 | [Lease-Owned Publication](#pattern-92-lease-owned-publication) | Reserve/commit/flush at lease scope, not per micro-batch. Deletes repeated publication ceremony from the hot path. |
| 93 | [Register-Fused Hot Loop](#pattern-93-register-fused-hot-loop) | Load a fixed lane group once into locals, store final bytes, and fold proof math from those same registers. No second pass over memory. |
| 94 | [Independent TLAB Paging](#pattern-94-independent-tlab-paging) | One page-aligned lease per worker, pre-faulted independently. Eliminates shared contiguous-region interference and scales better under oversubscription. |
| 95 | [Persistent Worker Harness](#pattern-95-persistent-worker-harness) | Keep worker threads alive outside the timed region. Deletes spawn/join lifecycle contamination from hot-path measurement and execution. |
| 96 | [Blocking Completion, Not Busy-Spin Coordination](#pattern-96-blocking-completion-not-busy-spin-coordination) | If coordination is not productive work, it must not consume a runnable core. Park/block workers and coordinator between epochs. |
| 97 | [Harness Decontamination Before Architectural Conclusions](#pattern-97-harness-decontamination-before-architectural-conclusions) | Never diagnose architecture from a benchmark still timing setup, lifecycle, or unrelated scaffolding. Strip contamination first. |
| 98 | [Contract-Family Scoreboard Separation](#pattern-98-contract-family-scoreboard-separation) | Keep same-contract numbers separate from contract-changing forks. Never let a different primitive replace the honest scoreboard. |
| 99 | [Baseline Freeze Before Validation](#pattern-99-baseline-freeze-before-validation) | Freeze writes, reads, and hot-op baselines before DST, buggify, or torture work so regressions and wins are provable. |
| 100 | [Logical-Equivalent Scale Validation](#pattern-100-logical-equivalent-scale-validation) | When physical scale is impossible on one machine, define an explicit non-cheating logical-equivalent validation protocol instead of fake claims. |
| 101 | [Topology Sweep To Find Real Cliffs](#pattern-101-topology-sweep-to-find-real-cliffs) | Sweep the actual machine topology and oversubscription horizon instead of sampling a few thread counts and guessing where the cliffs are. |

### Event Sourcing & Offline-First

| # | Pattern | One-Line Summary |
|---|---------|-----------------|
| 63 | [Append-Only Journal as SSOT](#pattern-63-append-only-journal-as-ssot-with-derived-projection) | Log is truth, accumulator is derived read-only cache. Eliminates state-divergence bugs structurally |
| 64 | [Epoch Genesis Block](#pattern-64-epoch-genesis-block-log-compaction-with-hash-chain-continuity) | Snapshot entry = new chain root with self-referential prev_hash + authority signature. Compact without breaking verification |
| 65 | [Speculative-Taint Propagation](#pattern-65-speculative-taint-propagation-offline-optimistic-writes) | `speculative_depth: u32` tags unconfirmed entries. Rejection → discard all entries tracing to rejected ancestor |
| 66 | [Execution Locus for Non-Idempotent Ops](#pattern-66-execution-locus-for-non-idempotent-operations) | Device records intent, Authority executes side effect on sync. Prevents "ran twice on sync" class of bugs |
| 67 | [Hybrid Logical Clock (HLC)](#pattern-67-hybrid-logical-clock-hlc-causal-ordering) | Physical clock + logical counter = total ordering without central time server. HLC → device_id lexicographic tie-break |
| 68 | [Content-Addressable Storage (CAS)](#pattern-68-content-addressable-storage-cas-for-log-payloads) | Large payloads stored by SHA-256 hash in sidecar table. Log entry holds `ExternalRef` pointer. Sync replicates both |

---

## CSSOT Enforcement (L084 — Read This)

**This document is the Canonical Single Source of Truth for production architecture patterns.**

**BEFORE writing any plan or designing any system:**
1. Read the Quick Index above (all 81 patterns)
2. For every architectural decision: does a pattern already exist? → USE IT
3. Don't re-derive from scratch what's already been battle-tested here

**AFTER implementing or discovering a new god-level pattern:**
1. Add it here following the existing format (Pattern N+1)
2. Update the Quick Index, Quick Reference, and appropriate category
3. Patterns not captured here will be re-derived (expensive), scattered (unfindable), or implemented inferior (L029)

**The cost structure:** Capturing a pattern at discovery = 15 minutes. Retroactively extracting patterns from 200k+ lines of code and 4 large plan files = the multi-session effort that produced this document. Capture once, reuse forever.

---

## What This Is (30 seconds)

This document contains the **exact Rust structs, enums, traits, and formulas** that survived adversarial multi-model convergence audits. It eliminates re-derivation: instead of spending 6 rounds discovering that you need a state machine, you copy the battle-tested `VaultState` enum pattern and configure it for your domain.

---

## Before → After

| Before | After |
|--------|-------|
| Spend 6+ audit rounds discovering concurrency race conditions | Copy the lock ordering + semaphore pattern, configure for your domain |
| Re-derive FMEA methodology from scratch every plan | Copy the RPN scoring template with thresholds, fill in your risks |
| Hand-wave "we'll add error handling" | Copy the structured error taxonomy with `is_retryable()`, `is_fatal()`, `remediation()` |
| Discover clock rollback attacks on round 14 | SP3 High-Water Mark pattern is pre-built — just wire it |
| Argue about config extraction vs hardcoding | Copy VaultConfig pattern with defaults, ranges, rationale, `validate()` |

---

## Prerequisites

**This guide assumes:** You are writing a 1000x architecture plan for a Rust-based system (with optional WASM compilation). All code is Rust. All patterns are Physics-level (framework-agnostic, platform-agnostic).

1. Familiarity with the 1000x rule set — `AGENTS.md` and `.ai-orchestra/rules/`. Verify: read `AGENTS.md` § Critical Rules.
2. Understanding of Physics vs Society distinction — `.ai-orchestra/rules/1000x-physics-vs-society.md`.
3. The plan you are writing has completed constraint enumeration (L079) — you know what you're building and why.

If the list is empty, write: "None — this works out of the box."

---

## The Patterns (Organized by Architectural Concern)

Each pattern includes:
- **What it solves** (the category of problem — L063)
- **The exact Rust code** (copy-paste ready, configure for your domain)
- **Why this specific shape** (the L055 deepest root that led here)
- **Source** (which plan + round discovered/hardened it)

---

### Pattern 1: Structured Error Taxonomy

**What it solves:** The entire category of "opaque errors that callers can't programmatically handle." Every system needs errors that are machine-readable, classifiable (retryable vs fatal), and self-documenting (remediation hints). Without this, every caller writes ad-hoc string matching.

**Source:** Vault §5s (Round 7), SDK Protocol §6 (Round 12)

```rust
/// YOUR_SYSTEM/src/domain/errors.rs
///
/// Pattern: Error code enum + error struct with classification methods.
/// Configure: Replace the variants and code ranges with your domain's error categories.
/// The SHAPE (enum + code_string + is_retryable + is_fatal + remediation) is the reusable primitive.

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SystemError {
    pub code: ErrorCode,
    pub message: String,
    pub remediation: Option<String>,
    pub context: Option<serde_json::Value>,  // Machine-readable diagnostic data
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum ErrorCode {
    // 1xxx: Initialization & configuration
    // 2xxx: Authentication & authorization
    // 3xxx: Resource access & lifecycle
    // 4xxx: Trust & identity
    // 5xxx: Storage & limits
    // 6xxx: Sync & replication
    // 7xxx: Internal errors
    //
    // YOUR DOMAIN: Replace these with your actual error categories.
    // The numbering convention (1xxx, 2xxx, ...) is the reusable pattern.
    // Each range maps to one architectural concern.
}

impl SystemError {
    /// Machine-readable error code string (e.g., "E1001").
    /// Stable across versions — callers can match on this.
    pub fn code_string(&self) -> &'static str {
        match self.code {
            // Map each variant to its code string.
            // This is the ONLY place code strings are defined (SSOT).
        }
    }

    /// Can the caller retry this operation and expect success?
    /// true = transient failure (network, temporary unavailability)
    /// false = permanent failure (invalid input, missing resource)
    pub fn is_retryable(&self) -> bool {
        matches!(self.code,
            ErrorCode::SyncFailed |
            ErrorCode::PlatformKeyStoreUnavailable
            // Add your retryable errors here
        )
    }

    /// Should the caller abort the entire workflow?
    /// true = unrecoverable (missing platform capability, revoked identity)
    /// false = specific operation failed, workflow can continue
    pub fn is_fatal(&self) -> bool {
        matches!(self.code,
            ErrorCode::NoPlatformKeyStore |
            ErrorCode::NotInitialized |
            ErrorCode::DeviceNotTrusted
            // Add your fatal errors here
        )
    }

    /// Programmatic remediation hint for client UI.
    /// NOT a debug message — this is what the END USER sees.
    /// Must be actionable: "Do X" not "Something went wrong."
    pub fn remediation(&self) -> &'static str {
        match self.code {
            ErrorCode::NoPlatformKeyStore =>
                "Install or enable platform secure storage (Keychain, KMS, TEE)",
            ErrorCode::InvalidMasterKey =>
                "Verify password and retry",
            ErrorCode::SyncFailed =>
                "Check network connection and retry",
            // Add your remediations here.
            // Every variant MUST have a remediation. "Contact support" is the fallback.
            _ => "Contact support",
        }
    }
}

/// JSON serialization for wire format (host ↔ kernel boundary)
impl From<SystemError> for serde_json::Value {
    fn from(e: SystemError) -> serde_json::Value {
        serde_json::json!({
            "error": true,
            "code": e.code_string(),
            "message": e.message,
            "remediation": e.remediation(),
            "retryable": e.is_retryable(),
            "fatal": e.is_fatal(),
            "context": e.context,
        })
    }
}
```

**Why this specific shape:** L055 chain: Callers can't handle errors → errors are opaque strings → no machine-readable classification → the error struct doesn't carry classification metadata → **deepest root: the error type was designed for humans (log messages) not machines (programmatic handling)**. Fix: error type carries machine-readable classification as methods, not as string patterns.

---

### Pattern 2: Connection / Lifecycle State Machine

**What it solves:** The entire category of "undefined behavior during state transitions." Any system with a lifecycle (boot → ready → operating → shutdown) needs explicit states, valid transitions, and structural prevention of invalid transitions.

**Source:** Reactive Daemon §8.6 (Round 14), Vault Self-Audit G1 (Round 8)

```rust
/// YOUR_SYSTEM/src/lifecycle.rs
///
/// Pattern: Enum of valid states + transition method that returns Result.
/// Invalid transitions are compile-time prevented by the match arms.
/// Configure: Replace the states and events with your domain's lifecycle.

/// Every possible state the system can be in.
/// Adding a new state forces handling it in every match (exhaustive).
pub enum SystemState {
    /// Initial state — not yet initialized
    Uninitialized,

    /// Initialization in progress (boot() called, not yet complete)
    Initializing,

    /// Initialized but locked (requires authentication/activation)
    Locked,

    /// Authentication/activation in progress
    Unlocking,

    /// Fully operational
    Operational,

    /// Synchronizing with external system (still operational, but sync-specific ops active)
    SyncInProgress {
        started_at: u64,
        cursor: String,
    },

    /// Credential/lease expired — must re-authenticate
    LeaseExpired,

    /// Shutting down gracefully (draining connections, flushing state)
    ShuttingDown,

    /// Terminal error — requires restart
    Error(SystemError),
}

/// Events that trigger state transitions.
pub enum LifecycleEvent {
    BootStarted,
    BootCompleted,
    BootFailed(SystemError),
    UnlockRequested,
    UnlockSucceeded,
    UnlockFailed(SystemError),
    SyncStarted { cursor: String },
    SyncCompleted,
    SyncFailed(SystemError),
    LeaseExpired,
    ShutdownRequested,
    ShutdownCompleted,
}

impl SystemState {
    /// Attempt a state transition. Returns Err if the transition is invalid.
    /// This is the ONLY place transitions happen (SSOT).
    pub fn transition(&mut self, event: LifecycleEvent) -> Result<(), TransitionError> {
        match (&*self, event) {
            // Valid transitions
            (SystemState::Uninitialized, LifecycleEvent::BootStarted) => {
                *self = SystemState::Initializing;
                Ok(())
            }
            (SystemState::Initializing, LifecycleEvent::BootCompleted) => {
                *self = SystemState::Locked;
                Ok(())
            }
            (SystemState::Initializing, LifecycleEvent::BootFailed(e)) => {
                *self = SystemState::Error(e);
                Ok(())
            }
            (SystemState::Locked, LifecycleEvent::UnlockRequested) => {
                *self = SystemState::Unlocking;
                Ok(())
            }
            (SystemState::Unlocking, LifecycleEvent::UnlockSucceeded) => {
                *self = SystemState::Operational;
                Ok(())
            }
            (SystemState::Unlocking, LifecycleEvent::UnlockFailed(e)) => {
                *self = SystemState::Locked;  // Return to locked, not error
                Ok(())
            }
            (SystemState::Operational, LifecycleEvent::SyncStarted { cursor }) => {
                *self = SystemState::SyncInProgress {
                    started_at: now_ms(),
                    cursor,
                };
                Ok(())
            }
            (SystemState::SyncInProgress { .. }, LifecycleEvent::SyncCompleted) => {
                *self = SystemState::Operational;
                Ok(())
            }
            (SystemState::Operational | SystemState::SyncInProgress { .. },
             LifecycleEvent::LeaseExpired) => {
                *self = SystemState::LeaseExpired;
                Ok(())
            }
            (_, LifecycleEvent::ShutdownRequested) => {
                *self = SystemState::ShuttingDown;
                Ok(())
            }

            // Everything else is invalid
            (current, event) => Err(TransitionError::Invalid {
                from: format!("{:?}", current),
                event: format!("{:?}", event),
            }),
        }
    }

    /// What operations are allowed in the current state?
    pub fn allowed_operations(&self) -> &'static [&'static str] {
        match self {
            SystemState::Uninitialized => &["boot"],
            SystemState::Initializing => &[],  // Wait for boot to complete
            SystemState::Locked => &["unlock"],
            SystemState::Unlocking => &[],  // Wait for unlock to complete
            SystemState::Operational => &["read", "write", "sync", "shutdown"],
            SystemState::SyncInProgress { .. } => &["read", "shutdown"],  // No writes during sync
            SystemState::LeaseExpired => &["unlock"],  // Must re-authenticate
            SystemState::ShuttingDown => &[],  // Draining
            SystemState::Error(_) => &["boot"],  // Can only retry boot
        }
    }
}
```

**Why this specific shape:** L055 chain: Callers invoke operations in wrong states → no state tracking → system assumes "ready" always → **deepest root: lifecycle is implicit, not a first-class enum**. Fix: explicit enum with exhaustive match forces every state to declare what operations are valid. Invalid transitions are structurally impossible.

---

### Pattern 3: Lock Ordering + Semaphore Bounds

**What it solves:** The entire category of deadlocks and resource pool exhaustion. Any system with multiple locks or connection pools needs (1) a defined acquisition order and (2) semaphore-gated access to prevent thundering herd.

**Source:** Reactive Daemon §8.5 (Round 16), Server-Side Kernel §6 (Round 11)

```rust
/// YOUR_SYSTEM/src/concurrency.rs
///
/// Pattern: Global semaphore limits concurrent access to expensive resources.
/// Lock ordering is documented and enforced by code structure.
///
/// LOCK ORDERING (acquire in this order, NEVER reverse):
///   1. Semaphore permit (cheapest — yields to tokio executor)
///   2. Read/write transaction (medium — OS-level lock)
///   3. Broadcast receiver (cheapest — just an Arc clone)
///
/// Reversing order (e.g., holding transaction then awaiting semaphore) = deadlock.

/// Semaphore capacity = pool_size / 2
/// Why /2: leaves half the pool for non-gated operations (health checks, metrics).
/// If pool_size = 16, semaphore = 8. 8 concurrent gated operations + 8 reserved.
const GATED_PERMIT_LIMIT: usize = 8;

static OPERATION_SEMAPHORE: tokio::sync::Semaphore =
    tokio::sync::Semaphore::const_new(GATED_PERMIT_LIMIT);

/// Example: gated database operation
async fn gated_db_operation(db: &Database, payload: &Payload) -> Result<()> {
    // Step 1: Acquire semaphore permit (may yield — cheap wait in tokio heap)
    let _permit = OPERATION_SEMAPHORE.acquire().await
        .map_err(|_| SystemError::new("SYSTEM_OVERLOAD", "Semaphore closed"))?;

    // Step 2: Now safe to open transaction — guaranteed to not exhaust pool
    let result = tokio::task::spawn_blocking(move || {
        let tx = db.transaction()?;
        // ... do work ...
        tx.commit()?;
        Ok(())
    }).await??;

    // Step 3: Permit auto-released when _permit dropped (RAII)
    Ok(result)
}

/// spawn_blocking pattern for synchronous FFI boundaries
/// ANY synchronous C-FFI (SQLite, OpenSSL, jemalloc) inside async Tokio
/// MUST use spawn_blocking to prevent executor starvation.
///
/// WRONG: let result = db.query(...)?;  // blocks async worker thread
/// CORRECT:
async fn safe_sync_call<F, T>(f: F) -> Result<T>
where
    F: FnOnce() -> Result<T> + Send + 'static,
    T: Send + 'static,
{
    tokio::task::spawn_blocking(f).await?
}
```

**Why this specific shape:** L055 chain: System hangs under load → all pool connections acquired → new operations block indefinitely → no limit on concurrent pool consumers → **deepest root: the pool has finite capacity but unlimited demand**. Fix: semaphore at pool_size/2 gates demand below supply. Queued tasks wait in tokio heap (cheap) not in OS pool (expensive).

---

### Pattern 4: SP3 High-Water Mark (Clock Rollback Prevention)

**What it solves:** The entire category of time-based attacks (clock rollback, lease resurrection, replay). Any system with time-bounded permissions (leases, sessions, tokens) needs a monotonic floor that survives OS clock manipulation.

**Source:** Vault §5 item 14 (Round 3), Server-Side Kernel §8 Clock Skew (Round 11)

```rust
/// YOUR_SYSTEM/src/time.rs
///
/// Pattern: Persisted monotonic counter prevents clock rollback.
/// effective_time = MAX(system_clock, persisted_hwm, credential.issued_at)
///
/// Even if attacker rolls back OS clock, they cannot go below:
///   1. The highest time the system ever saw (persisted HWM)
///   2. The time the credential was signed (issued_at — cryptographic floor)

/// CRITICAL: HWM is persisted in the database (source of truth).
/// In-memory AtomicU64 is a HOT CACHE — updated AFTER successful commit.
/// On crash recovery, HWM is loaded from database, not from memory.

use std::sync::atomic::{AtomicU64, Ordering};

static HWM_CACHE: AtomicU64 = AtomicU64::new(0);

/// Compute effective time with SP3 monotonic floor.
/// Returns the HIGHEST of (wall clock, persisted HWM, credential issued_at).
///
/// `credential_issued_at_ms`: The `issued_at` field from the signed credential.
///   This is a cryptographic floor — even after wiping the local HWM database,
///   the attacker cannot travel back before the moment the credential was signed.
pub fn effective_time_ms(credential_issued_at_ms: Option<u64>) -> u64 {
    let wall_now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as u64;

    let hwm = HWM_CACHE.load(Ordering::SeqCst);

    let issued_at = credential_issued_at_ms.unwrap_or(0);

    wall_now.max(hwm).max(issued_at)
}

/// Atomic HWM update + state write in the SAME database transaction.
/// Both succeed or neither — prevents split-brain on crash.
pub fn atomic_hwm_write(
    db: &rusqlite::Connection,
    new_effective_time: u64,
    state_write: impl FnOnce(&rusqlite::Transaction) -> Result<()>,
) -> Result<()> {
    let tx = db.transaction()?;

    // 1. Update HWM in database (source of truth)
    tx.execute(
        "UPDATE clock_hwm SET hwm_ms = MAX(hwm_ms, ?1) WHERE id = 1",
        [new_effective_time],
    )?;

    // 2. Execute the state write in the same transaction
    state_write(&tx)?;

    // 3. Commit atomically
    tx.commit()?;

    // 4. Update in-memory cache AFTER commit (not before)
    HWM_CACHE.store(new_effective_time, Ordering::SeqCst);

    Ok(())
}

/// Clock skew detection. Call before any time-bounded operation.
/// Allowed skew: ±30 seconds (NTP oscillation, CPU scheduling delays).
const CLOCK_SKEW_TOLERANCE_MS: u64 = 30_000;

pub fn check_clock_skew(claimed_time_ms: u64) -> Result<(), SystemError> {
    let effective = effective_time_ms(Some(claimed_time_ms));
    let wall_now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as u64;

    if claimed_time_ms > wall_now + CLOCK_SKEW_TOLERANCE_MS {
        return Err(SystemError {
            code: ErrorCode::ClockSkew,
            message: format!(
                "Claimed time {}ms is {}ms ahead of wall clock",
                claimed_time_ms,
                claimed_time_ms - wall_now
            ),
            remediation: Some("Sync your device clock with network time".into()),
            context: None,
        });
    }

    Ok(())
}
```

**Why this specific shape:** L055 chain: Expired lease works again → attacker rolled back OS clock → system uses `SystemTime::now()` directly → `SystemTime::now()` is mutable by the OS owner → **deepest root: time is treated as trustworthy input, but the device owner controls it**. Fix: `effective_time = MAX(clock, hwm, issued_at)` creates a mathematical floor that survives clock manipulation.

---

### Pattern 5: Config Extraction (Society → Data)

**What it solves:** The entire category of "hardcoded magic numbers scattered across code." Any system with tunable parameters needs a single struct with defaults, valid ranges, rationale for each default, and a `validate()` method.

**Source:** Vault §5p (Round 7), L083 defaults principle

```rust
/// YOUR_SYSTEM/src/config.rs
///
/// Pattern: All tunable Society values in ONE struct with:
///   1. Secure defaults (L083 — maximally capable out of the box)
///   2. Valid ranges (min/max per field)
///   3. Rationale for each default (WHY this number, not just WHAT)
///   4. validate() method called once at boot
///
/// L083: VaultConfig::new() produces a fully operational system.
/// No .with_X() methods for capability enablement.
/// Optional builder methods exist ONLY for consumer preferences.

#[derive(Clone, Debug)]
pub struct SystemConfig {
    // === Category 1: Lifecycle ===
    pub session_ttl_secs: u64,
    // default: 3600 (1h), min: 60, max: 86400 (24h)
    // Rationale: short TTL limits exposure if session is compromised

    pub max_concurrent_operations: u32,
    // default: 100, min: 1, max: 10_000
    // Rationale: prevents resource exhaustion under load

    // === Category 2: Storage ===
    pub max_payload_size_bytes: usize,
    // default: 65536 (64 KiB), min: 1024, max: 1_000_000
    // Rationale: payloads (API keys, configs) are small; limit prevents OOM

    pub max_items: u32,
    // default: 10_000, min: 1, max: 100_000
    // Rationale: practical limit for WASM linear memory + device storage

    // === Category 3: Cryptographic ===
    pub argon2id_memory_mebi: u32,
    // default: 64 (64 MiB), min: 19 (OWASP min), max: 256
    // Rationale: OWASP-compliant defaults, tunable per deployment

    pub argon2id_iterations: u32,
    // default: 3, min: 2, max: 10

    pub argon2id_parallelism: u32,
    // default: 4, min: 1, max: 8

    // === Category 4: Sync & replication ===
    pub sync_batch_size: u32,
    // default: 100 items per page, min: 10, max: 10_000
    // Rationale: cursor-based pagination. Larger batches = fewer round-trips.

    pub sync_retry_backoff_ms: u64,
    // default: 1000, min: 100, max: 60_000
    // Rationale: exponential backoff base for connection failures

    pub max_delta_queue_per_client: u32,
    // default: 1_000, min: 100, max: 10_000
    // Rationale: slow client backpressure — evict on overflow

    // === Category 5: Audit & observability ===
    pub audit_log_retention_days: u32,
    // default: 90, min: 7, max: 3650 (10 years)
    // Rationale: compliance + forensics window

    pub redact_names_in_logs: bool,
    // default: true
    // Rationale: defense in depth — names are sensitive metadata
}

impl SystemConfig {
    /// L083: Defaults are maximally capable. This produces a fully operational system.
    pub fn new() -> Self {
        SystemConfig {
            session_ttl_secs: 3600,
            max_concurrent_operations: 100,
            max_payload_size_bytes: 65536,
            max_items: 10_000,
            argon2id_memory_mebi: 64,
            argon2id_iterations: 3,
            argon2id_parallelism: 4,
            sync_batch_size: 100,
            sync_retry_backoff_ms: 1000,
            max_delta_queue_per_client: 1_000,
            audit_log_retention_days: 90,
            redact_names_in_logs: true,
        }
    }

    /// Called once at boot. Rejects invalid configurations before any work begins.
    /// This is the ONLY place range validation lives (SSOT).
    pub fn validate(&self) -> Result<(), SystemError> {
        let checks: Vec<(&str, bool, &str)> = vec![
            ("session_ttl_secs", self.session_ttl_secs >= 60 && self.session_ttl_secs <= 86400,
             "must be 60..=86400"),
            ("max_concurrent_operations", self.max_concurrent_operations >= 1 && self.max_concurrent_operations <= 10_000,
             "must be 1..=10000"),
            ("max_payload_size_bytes", self.max_payload_size_bytes >= 1024 && self.max_payload_size_bytes <= 1_000_000,
             "must be 1024..=1000000"),
            ("argon2id_memory_mebi", self.argon2id_memory_mebi >= 19,
             "must be ≥19 (OWASP minimum)"),
            ("max_items", self.max_items <= 100_000,
             "must be ≤100000"),
        ];

        for (field, valid, msg) in checks {
            if !valid {
                return Err(SystemError {
                    code: ErrorCode::InvalidConfig,
                    message: format!("{}: {}", field, msg),
                    remediation: Some(format!("Adjust SystemConfig::{}", field)),
                    context: None,
                });
            }
        }
        Ok(())
    }
}
```

**Why this specific shape:** L055 chain: Magic number causes failure in production → number was hardcoded in source → changing it requires code change + rebuild → **deepest root: tunable Society values embedded in Physics code**. Fix: single config struct makes all tunables visible, validated, documented, and changeable without code modification.

---

### Pattern 6: FMEA Risk Registry

**What it solves:** The entire category of "security risks discovered too late." FMEA (Failure Mode and Effects Analysis) forces you to enumerate every boundary, score every risk, and require structural mitigation above a threshold — BEFORE implementation.

**Source:** Vault §5i (Round 5), 1000x Security Protocol SP primitives

```rust
/// YOUR_SYSTEM/plan-document.md (this is a PLAN pattern, not code)
///
/// Pattern: For every trust boundary in your system, enumerate failure modes
/// and score them with RPN = Severity × Probability × Detection.
///
/// RPN thresholds:
///   P0 (>300): Structural redesign required. Block deployment.
///   P1 (150-300): Must fix before first real user.
///   P2 (50-149): Fix in next sprint after launch.
///   P3 (<50): Document and accept or defer.
///
/// The 5 FMEA questions (ask for EVERY boundary):
///   1. What if this check is SKIPPED entirely? (bypass)
///   2. What if the DATA this check relies on is MODIFIED? (tampering)
///   3. What if this check PASSES malicious data downstream? (injection)
///   4. What if the ATTACKER controls timing? (race condition, replay)
///   5. What if a DEPENDENCY in this path is compromised? (supply chain)
```

**FMEA table template** (copy into your plan, fill in your boundaries):

```markdown
| Boundary | Failure Mode | S | P | D | RPN | Priority | Structural Defense |
|----------|-------------|---|---|---|-----|----------|--------------------|
| [System ↔ Host] | [Host clones secret bytes to JS heap] | 10 | 4 | 6 | 240 | P1 | [Return opaque handle, not bytes] |
| [System ↔ Sync] | [Sync relay tampers with payload] | 8 | 3 | 9 | 216 | P1 | [SP4: detached signature verified client-side] |
| [Handle resolution] | [Attacker uses handle in wrong context] | 9 | 4 | 8 | 288 | P1 | [SP7: HMAC includes context_binding] |
| [Key material in RAM] | [Infostealer reads process memory] | 10 | 5 | 2 | 100 | P2 | [Zeroizing on drop, short TTL, decrypt-on-demand] |

Scoring guide:
  Severity (1-10): 10 = complete system compromise, 1 = cosmetic issue
  Probability (1-10): 10 = will happen every day, 1 = requires nation-state attacker
  Detection (1-10): 10 = caught immediately by automated test, 1 = silent for months
  Higher detection score = EASIER to catch = LOWER risk
```

**Why this specific shape:** L055 chain: Security vulnerability discovered in production → boundary wasn't analyzed pre-implementation → no systematic analysis method → **deepest root: security analysis is ad-hoc, not structural**. Fix: FMEA forces systematic enumeration of EVERY boundary with scored risks. P0 risks (>300 RPN) block deployment structurally.

---

### Pattern 7: Backpressure + Slow Client Handling

**What it solves:** The entire category of "unbounded queue growth causing OOM." Any system with producers and consumers at different speeds needs explicit backpressure with bounded queues and graceful degradation.

**Source:** Reactive Daemon §8.4-8.5 (Rounds 14-18)

```rust
/// YOUR_SYSTEM/src/backpressure.rs
///
/// Pattern: Broadcast channel with explicit lag detection + SYNC_REQUIRED recovery.
/// The channel capacity is NOT a performance tuning knob — it's a structural safety bound.
///
/// Capacity calculation (from RAM budget, not arbitrary):
///   max_batch_size × capacity < acceptable_ram_budget
///   14MB × 16 = 224MB — survivable. Client gets SYNC_REQUIRED before OOM.

const MAX_BATCH_SIZE_BYTES: usize = 14_000_000;  // Measured worst-case batch
const BROADCAST_CAPACITY: usize = 16;

// Verify at startup
debug_assert!(
    MAX_BATCH_SIZE_BYTES * BROADCAST_CAPACITY < 1_000_000_000,
    "Broadcast RAM budget exceeds 1GB"
);

/// Server-side: detect when client falls behind
async fn serve_client(
    mut writeset_rx: broadcast::Receiver<Arc<Vec<Delta>>>,
    ws_sender: &mut WebSocketSender,
    client_id: &str,
) -> Result<()> {
    loop {
        match writeset_rx.recv().await {
            Ok(batch) => {
                // Normal: evaluate subscriptions and push delta
                let delta = evaluate_for_client(&batch, client_id);
                if !delta.is_empty() {
                    ws_sender.send(encode_delta(&delta)).await?;
                }
            }
            Err(broadcast::error::RecvError::Lagged(count)) => {
                // Client fell behind by `count` batches.
                // Delta chain is broken — client state is corrupted.
                // Only recovery: full re-sync.
                tracing::warn!(
                    client_id = %client_id,
                    missed = count,
                    "Broadcast lag — sending SYNC_REQUIRED"
                );
                ws_sender.send(sync_required_frame()).await?;
                // Client clears local cache and requests full state
            }
            Err(broadcast::error::RecvError::Closed) => break,
        }
    }
    Ok(())
}

/// Per-send timeout: detect dead connections
/// Measures NETWORK STALL, not total operation time.
/// A large sync can stream for 60+ seconds as long as TCP keeps draining.
const SEND_TIMEOUT_SECS: u64 = 5;

async fn send_with_timeout(
    ws: &mut WebSocketSender,
    data: &[u8],
    client_id: &str,
) -> Result<()> {
    let result = tokio::time::timeout(
        Duration::from_secs(SEND_TIMEOUT_SECS),
        ws.send(data),
    ).await;

    match result {
        Ok(Ok(())) => Ok(()),
        Ok(Err(e)) => Err(e.into()),
        Err(_) => {
            tracing::warn!(client_id = %client_id, "Send stalled >5s — dropping");
            Err(SystemError::new("CLIENT_TIMEOUT", "Network stall detected"))
        }
    }
}
```

**Chunked hydration memory bound** (prevents OOM on initial sync):

```rust
/// Per-client memory: CHUNK_SIZE × sizeof(Entity)
/// 1000 × ~10KB = 10MB per client
/// 10 simultaneous reconnects = 100MB, not 2.5GB
const CHUNK_SIZE: usize = 1000;

async fn chunked_sync(
    ws: &mut WebSocketSender,
    db: &Database,
    workspace_id: &str,
) -> Result<()> {
    let mut offset = 0;

    loop {
        let entities = db.query_paginated(workspace_id, offset, CHUNK_SIZE).await?;
        if entities.is_empty() { break; }

        send_with_timeout(ws, &encode_chunk(&entities), workspace_id).await?;

        // entities dropped here — memory reclaimed before next batch
        offset += entities.len();
        tokio::task::yield_now().await;  // Yield to other tasks
    }

    Ok(())
}
```

**Why this specific shape:** L055 chain: Server OOM under load → broadcast channel grows unbounded → slow client holds old messages in memory → no eviction policy → **deepest root: channel capacity is unbounded, which means RAM usage is unbounded**. Fix: bounded capacity derived from RAM budget. Slow clients get SYNC_REQUIRED (recoverable) instead of OOM (unrecoverable).

---

### Pattern 8: Exponential Backoff with Cryptographic Jitter

**What it solves:** The entire category of thundering herd on reconnection. When N clients reconnect simultaneously (server restart, network recovery), they must spread their retry attempts to prevent overwhelming the server.

**Source:** Reactive Daemon §8.4 (Round 17)

```rust
/// YOUR_SYSTEM/src/reconnect.rs
///
/// Pattern: Exponential backoff + cryptographic jitter.
/// Jitter MUST be cryptographic (random), not deterministic (client_id % N).
/// Deterministic jitter creates resonance patterns with sequential IDs.

use rand::Rng;

pub struct ReconnectPolicy {
    attempt: u32,
    base_ms: u64,      // default: 1000
    max_ms: u64,        // default: 30000
    jitter_ms: u64,     // default: 5000
}

impl ReconnectPolicy {
    pub fn new() -> Self {
        ReconnectPolicy {
            attempt: 0,
            base_ms: 1000,
            max_ms: 30_000,
            jitter_ms: 5_000,
        }
    }

    /// Compute delay for next reconnection attempt.
    /// Exponential: 1s, 2s, 4s, 8s, ... capped at max_ms.
    /// Plus cryptographic jitter: random 0..jitter_ms.
    pub fn next_delay(&mut self) -> Duration {
        let backoff = (self.base_ms * 2u64.pow(self.attempt)).min(self.max_ms);
        let jitter = rand::thread_rng().gen_range(0..self.jitter_ms);
        self.attempt += 1;
        Duration::from_millis(backoff + jitter)
    }

    /// Reset on successful connection.
    pub fn reset(&mut self) {
        self.attempt = 0;
    }
}

// Usage:
// let mut policy = ReconnectPolicy::new();
// loop {
//     match connect().await {
//         Ok(conn) => { policy.reset(); use_connection(conn).await; }
//         Err(_) => { tokio::time::sleep(policy.next_delay()).await; }
//     }
// }
```

**Why this specific shape:** L055 chain: Server overwhelmed on restart → all clients reconnect at t=0 → no delay → **deepest root: deterministic retry timing creates synchronized demand spikes**. Fix: exponential backoff spreads attempts over time, cryptographic jitter prevents N clients from aligning on the same delay.

---

### Pattern 9: DNS Rebinding / SSRF Prevention

**What it solves:** The entire category of TOCTOU (Time-Of-Check-To-Time-Of-Use) DNS attacks. Any system that makes outbound HTTP requests based on user-provided URLs must resolve DNS once, validate the IP, then pin the resolved address for the actual request.

**Source:** Reactive Daemon §8.7 (Round 18)

```rust
/// YOUR_SYSTEM/src/network.rs
///
/// Pattern: Resolve → Validate → Pin. Three steps, always in this order.
/// The attacker's TTL=0 DNS returns public IP (passes check) then 127.0.0.1.
/// Pinning prevents reqwest from re-resolving.

use std::net::{IpAddr, ToSocketAddrs};

/// Helper: detect private IP ranges (RFC 1918, loopback, link-local)
fn is_private_or_loopback(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => v4.is_private() || v4.is_loopback() || v4.is_link_local(),
        IpAddr::V6(v6) => v6.is_loopback(),
    }
}

pub async fn safe_outbound_request(
    url: &str,
    payload: &[u8],
    signing_secret: &str,
) -> Result<reqwest::Response> {
    let parsed = url::Url::parse(url)?;

    // Step 1: Validate scheme
    if parsed.scheme() != "https" {
        return Err(SystemError::new("SCHEME_NOT_ALLOWED", "Only HTTPS allowed"));
    }

    // Step 2: Resolve hostname ONCE
    let host = parsed.host_str()
        .ok_or_else(|| SystemError::new("NO_HOST", "URL has no host"))?;
    let socket_addrs: Vec<_> = (host, 443).to_socket_addrs()?.collect();

    if socket_addrs.is_empty() {
        return Err(SystemError::new("DNS_FAILED", "Resolution returned no addresses"));
    }

    // Step 3: Validate resolved IP (CHECK)
    let resolved_ip = socket_addrs[0].ip();
    if is_private_or_loopback(&resolved_ip) {
        return Err(SystemError::new("PRIVATE_IP", "Resolved to private/loopback address"));
    }

    // Step 4: Pin validated socket address (USE)
    // reqwest will NOT re-resolve — it uses the pinned address
    let client = reqwest::ClientBuilder::new()
        .resolve(host, socket_addrs[0])
        .build()?;

    // Step 5: Compute request signature
    let signature = hmac_sha256(signing_secret.as_bytes(), payload);

    // Step 6: Send with signature header
    let response = client
        .post(url)
        .header("X-Signature", format!("sha256={}", hex::encode(signature)))
        .header("Content-Type", "application/json")
        .body(payload.to_vec())
        .send()
        .await?;

    Ok(response)
}
```

**Why this specific shape:** L055 chain: Attacker reaches internal service via webhook → DNS returns different IP on second resolution → HTTP library re-resolves between check and use → **deepest root: DNS resolution is not pinned between validation and use (TOCTOU)**. Fix: resolve once, validate once, pin the result. reqwest's `.resolve()` method eliminates the second resolution.

---

### Pattern 10: Group Commit (Amortized Durability)

**What it solves:** The entire category of "fsync-per-write latency." Any system writing to durable storage (SQLite, commit log, WAL) can amortize the fsync cost across multiple writes that arrive within a brief accumulation window.

**Source:** Reactive Daemon §8.2 (Round 9)

```rust
/// YOUR_SYSTEM/src/writer.rs
///
/// Pattern: MPSC channel collects writes → accumulate batch → single fsync → broadcast.
/// SLO: Individual replies within ~1ms. fsync cost amortized across N writes.
/// Target: 10,000 TPS on commodity SSD.

use tokio::sync::{mpsc, oneshot, broadcast};

pub struct WriteRequest {
    pub payload: Vec<u8>,
    pub reply: oneshot::Sender<Result<WriteResult>>,
}

/// The writer loop runs on a SINGLE thread.
/// Serialized access = no locks needed. fsync = amortized.
pub fn writer_loop(
    mut rx: mpsc::Receiver<WriteRequest>,
    mut log: CommitLog,
    broadcast_tx: broadcast::Sender<Arc<Vec<u8>>>,
) {
    let mut pending_replies: Vec<oneshot::Sender<Result<WriteResult>>> = Vec::new();
    let mut pending_payloads: Vec<Vec<u8>> = Vec::new();

    loop {
        // 1. Block until at least one write arrives (fairness)
        let first = match rx.blocking_recv() {
            Some(req) => req,
            None => break, // Channel closed — shutdown
        };
        pending_replies.push(first.reply);
        pending_payloads.push(first.payload);

        // 2. Drain all immediately available writes (batch accumulation)
        // Accumulate up to 1000 OR until queue is momentarily empty.
        while pending_payloads.len() < 1000 {
            match rx.try_recv() {
                Ok(req) => {
                    pending_replies.push(req.reply);
                    pending_payloads.push(req.payload);
                }
                Err(_) => break, // Queue empty — flush now
            }
        }

        // 3. Single fsync for the entire batch
        for payload in &pending_payloads {
            log.append_framed(payload);  // [u32 len][payload][u32 CRC32]
        }
        log.fsync();  // ONE hardware fsync covers entire batch

        // 4. Broadcast entire batch as ONE message
        let batch = Arc::new(pending_payloads.drain(..).collect::<Vec<_>>());
        let _ = broadcast_tx.send(batch);

        // 5. Resolve all pending replies
        for reply in pending_replies.drain(..) {
            let _ = reply.send(Ok(WriteResult::success()));
        }
    }
}

/// Framed commit log entry with CRC32 for torn write detection.
/// Power loss mid-write → truncated entry → CRC mismatch → safely truncate log.
impl CommitLog {
    pub fn append_framed(&mut self, payload: &[u8]) {
        let length = payload.len() as u32;
        let mut frame = Vec::with_capacity(payload.len() + 8);

        // [u32 length]
        frame.extend_from_slice(&length.to_le_bytes());
        // [payload]
        frame.extend_from_slice(payload);
        // [u32 CRC32 over length+payload]
        let crc = crc32fast::hash(&frame);
        frame.extend_from_slice(&crc.to_le_bytes());

        self.file.write_all(&frame).unwrap();
    }

    pub fn fsync(&mut self) {
        self.file.sync_all().unwrap();
    }

    /// Crash recovery: read frames until CRC mismatch or EOF.
    /// Truncate at the first corrupt frame (safe — it was never fsync'd).
    pub fn recover(&mut self) -> Vec<Vec<u8>> {
        let mut entries = Vec::new();
        let mut reader = std::io::BufReader::new(&self.file);

        loop {
            let mut len_bytes = [0u8; 4];
            if reader.read_exact(&mut len_bytes).is_err() { break; }
            let length = u32::from_le_bytes(len_bytes) as usize;

            let mut payload = vec![0u8; length];
            if reader.read_exact(&mut payload).is_err() {
                tracing::warn!("Torn write: incomplete payload");
                break;
            }

            let mut crc_bytes = [0u8; 4];
            if reader.read_exact(&mut crc_bytes).is_err() {
                tracing::warn!("Torn write: incomplete CRC");
                break;
            }

            let expected = crc32fast::hash(&[&len_bytes[..], &payload[..]].concat());
            let actual = u32::from_le_bytes(crc_bytes);
            if expected != actual {
                tracing::warn!("CRC mismatch: expected {expected}, got {actual}");
                break;
            }

            entries.push(payload);
        }
        entries
    }
}
```

**Why this specific shape:** L055 chain: Write latency is 5ms → fsync after every write → fsync is hardware-limited (~200/s on SSD) → each write pays full fsync cost → **deepest root: 1:1 ratio between writes and fsyncs**. Fix: N:1 ratio via batch accumulation. 1000 writes × 1 fsync = 0.005ms per write instead of 5ms.

---

### Pattern 11: KernelReducer Trait (Pure State Transitions)

**What it solves:** The entire category of "state mutation mixed with IO." Any system with multiple state machines (FSM, data sources, ambient context) needs a pure reducer trait that separates state transformation from persistence and distribution.

**Source:** Server-Side Kernel §8 (Round 11)

```rust
/// YOUR_SYSTEM/src/reducer.rs
///
/// Pattern: Pure reducer trait. No async. No IO. No DB access.
/// The persistence layer (DB Writer) orchestrates: load → reduce → persist.
///
/// The trait IS the generative primitive (L069):
///   - FsmReducer: implements reduce() for FSM transitions
///   - DataSourceReducer: implements reduce() for data source refresh
///   - AmbientReducer: implements reduce() for ambient context updates
///   - YOUR_REDUCER: implements reduce() for your domain's state transitions
///
/// All share the same persistence, distribution, and error handling infrastructure.

pub trait KernelReducer: Send + Sync {
    /// The kind string this reducer handles (e.g., "fsm_dispatch").
    /// Used for registry-based routing (no match arms in dispatch).
    fn kind(&self) -> &'static str;

    /// PURE state transform. Deterministic. No side effects.
    /// Input: current state bytes (from DB) + input bytes (from request).
    /// Output: new state bytes (to persist) OR error.
    fn reduce(
        &self,
        current_state_bytes: &[u8],
        input_bytes: &[u8],
    ) -> Result<Vec<u8>, SystemError>;

    /// Entity ID pattern for this reducer's state storage.
    /// e.g., "fsm:{workspace_id}:{entity_id}"
    fn state_entity_id(&self, workspace_id: &str, subject_id: &str) -> String;
}

/// Registry: SSOT for which kinds are reducer-backed.
/// Adding a new reducer = ONE registration. No dispatch changes needed.
pub struct ReducerRegistry {
    inner: HashMap<&'static str, Arc<dyn KernelReducer>>,
}

impl ReducerRegistry {
    pub fn new() -> Self {
        Self {
            inner: HashMap::from([
                ("fsm_dispatch", Arc::new(FsmReducer) as Arc<dyn KernelReducer>),
                // Future: register new reducers here. ONE line each.
            ]),
        }
    }

    pub fn get(&self, kind: &str) -> Option<&Arc<dyn KernelReducer>> {
        self.inner.get(kind)
    }
}

/// Dispatch routing: registry check FIRST, then hardcoded kinds.
/// If kind is in registry → route to reducer pipeline.
/// This eliminates the entire category of "forgot to update the router."
pub fn classify_request(kind: &str, registry: &ReducerRegistry) -> RequestPath {
    if registry.get(kind).is_some() {
        return RequestPath::ReducerWrite;
    }
    match kind {
        "query" | "find_by_type" => RequestPath::Read,
        "transact" => RequestPath::DirectWrite,
        _ => RequestPath::Unknown,
    }
}
```

**Panic recovery** (DB Writer wraps all reducer calls):

```rust
use std::panic::{catch_unwind, AssertUnwindSafe};

let result = catch_unwind(AssertUnwindSafe(|| {
    reducer.reduce(&current_state_bytes, &input_bytes)
}));

match result {
    Ok(Ok(new_state)) => { /* persist + broadcast */ }
    Ok(Err(e)) => { reply.send(Err(e)); continue; }  // Application error
    Err(_) => {
        tracing::error!("Reducer panic for kind={}", reducer.kind());
        reply.send(Err(SystemError::new("REDUCER_PANIC", "...")));
        continue;  // Writer loop continues — immortal
    }
}
```

**Why this specific shape:** L055 chain: New state machine requires touching dispatch, persistence, and distribution code → coupling between state logic and IO → **deepest root: state transformation is not a first-class trait**. Fix: KernelReducer trait separates pure logic from infrastructure. New reducer = implement trait + register. Zero changes to dispatch, persistence, or distribution.

---

### Pattern 12: Data Integrity Guards

**What it solves:** The entire category of "poison data corrupting downstream systems silently." Validates at ingress (once) to prevent NaN/Infinity, future timestamps, oversized payloads, and excessive nesting from entering the canonical store.

**Source:** Reactive Daemon §1c (Round 20), Server-Side Kernel Task 0430

```rust
/// YOUR_SYSTEM/src/validation.rs
///
/// Pattern: Validate at ingress. Once. Structurally.
/// Downstream code NEVER validates — it trusts the ingress gate.
/// This is L063: one structural property (ingress validation) eliminates
/// the entire category of "poison data in canonical store."

/// IEEE-754 NaN/Infinity guard
/// Why: CBOR can encode NaN (0x7E00) and Infinity (0x7C00, 0xFC00).
/// They pass through Rust serde → WebSocket → JS without error.
/// React renders { width: NaN } as "NaNpx" → layout panic.
/// JSON.stringify(NaN) → throws → API integration fails.
pub fn validate_no_non_finite(value: &serde_json::Value) -> Result<(), SystemError> {
    match value {
        serde_json::Value::Number(n) => {
            if let Some(f) = n.as_f64() {
                if !f.is_finite() {
                    return Err(SystemError::new(
                        "NON_FINITE_FLOAT",
                        format!("Value contains non-finite float: {}", f),
                    ));
                }
            }
            Ok(())
        }
        serde_json::Value::Array(arr) =>
            arr.iter().try_for_each(validate_no_non_finite),
        serde_json::Value::Object(obj) =>
            obj.values().try_for_each(validate_no_non_finite),
        _ => Ok(()),
    }
}

/// Payload size guard
pub fn validate_payload_size(payload: &[u8], max_bytes: usize) -> Result<(), SystemError> {
    if payload.len() > max_bytes {
        return Err(SystemError::new(
            "PAYLOAD_TOO_LARGE",
            format!("Payload {} bytes exceeds limit {} bytes", payload.len(), max_bytes),
        ));
    }
    Ok(())
}

/// Future timestamp guard
/// Why: Client with clock set to 2099 gets data timestamped "from the future."
/// Downstream causality ordering breaks. Log replay has inverted time.
const CLOCK_SKEW_TOLERANCE_MS: u64 = 5_000;

pub fn validate_timestamp_not_future(claimed_ms: u64) -> Result<(), SystemError> {
    let now_ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as u64;

    if claimed_ms > now_ms + CLOCK_SKEW_TOLERANCE_MS {
        return Err(SystemError::new(
            "FUTURE_TIMESTAMP",
            format!("Timestamp {}ms is {}ms ahead of wall clock", claimed_ms, claimed_ms - now_ms),
        ));
    }
    Ok(())
}

/// No-op detection: skip write + broadcast when state unchanged.
/// Prevents unnecessary fsync, broadcast, and downstream reprocessing.
pub fn is_noop(old_state: &[u8], new_state: &[u8]) -> bool {
    old_state == new_state
}
```

**Why this specific shape:** L055 chain: Downstream system crashes on bad data → poison data in canonical store → no validation at write time → **deepest root: validation is per-consumer (N places) instead of per-ingress (1 place)**. Fix: validate once at ingress. Everything downstream trusts the store. One guard eliminates N per-consumer checks.

---

### Pattern 13: Red Team Methodology

**What it solves:** The entire category of "unknown attack vectors." Red teaming forces you to DISCOVER structural weaknesses by assuming the attacker is smarter than you and systematically escalating attack sophistication.

**Source:** Vault §5q (Round 7)

**Red team template** (copy into your plan, run 6 escalating rounds):

```markdown
### Red Team Round [N]: [Attack Name]

**Attacker Profile:** [Capability level — network observer / compromised server / device owner / insider]

**Attack Scenario:**
1. Attacker does [specific action with specific tool]
2. System responds with [what the attacker observes]
3. Attacker exploits [specific weakness] to achieve [specific goal]

**Discovery:** [What structural weakness does this expose?]

**Structural Fix:** [What architectural property makes this attack impossible?]
  Reference: [SP1-SP9 or other security primitive]

**Outcome Table:**
| Attack Step | Without Fix | With Fix |
|-------------|------------|----------|
| [Step 1] | [Attacker succeeds because...] | [Attack fails because...] |
| [Step 2] | [...] | [...] |
```

**Escalation ladder** (each round assumes the attacker broke the previous round's fix):

| Round | Attacker Capability | Target |
|-------|-------------------|--------|
| 1 | Network observer (passive) | Can they read plaintext? |
| 2 | Network MITM (active) | Can they modify data in transit? |
| 3 | Device owner (OS-level access) | Can they bypass local checks? |
| 4 | Side-channel observer (timing, memory) | Can they extract secrets indirectly? |
| 5 | Compromised server (has backend access) | Can they impersonate users? |
| 6 | Insider (has source code + credentials) | Can they bypass compiled verification? |

**Why this specific shape:** L055 chain: Vulnerability found in production → wasn't considered during design → design process doesn't include adversarial thinking → **deepest root: security design assumes benign actors, not adversaries**. Fix: systematic escalation forces you to think like an attacker at increasing capability levels. Each round produces a structural fix, not a patch.

---

### Pattern 14: Wire Format + Canonical Bytes

**What it solves:** The entire category of "ambiguous serialization causing signature verification failures." Any system with signed payloads needs canonical byte representation — the exact bytes that are signed must be deterministic and reproducible.

**Source:** Vault §5r + §5h (Round 5), 1000x Security Protocol SP4

```rust
/// YOUR_SYSTEM/src/wire.rs
///
/// Pattern: Detached signatures over canonical bytes.
/// NEVER embed signature inside the signed payload.
/// ALWAYS define the exact bytes being signed.

/// Canonical CBOR: sorted keys, deterministic encoding (RFC 8949 §4.2)
pub fn canonical_cbor(value: &impl Serialize) -> Result<Vec<u8>> {
    let mut buf = Vec::new();
    // cbor4ii with canonical mode produces sorted keys + deterministic encoding
    cbor4ii::serde::to_writer(&mut buf, value)?;
    Ok(buf)
}

/// Sign: payload → canonical bytes → signature (detached)
pub fn sign_detached(payload: &impl Serialize, private_key: &[u8]) -> Result<(Vec<u8>, Vec<u8>)> {
    let canonical_bytes = canonical_cbor(payload)?;
    let signature = ed25519_sign(&canonical_bytes, private_key);
    Ok((canonical_bytes, signature))
}

/// Verify: reconstruct canonical bytes from received payload, verify against signature
pub fn verify_detached(
    payload: &impl Serialize,
    signature: &[u8],
    public_key: &[u8],
) -> Result<bool> {
    let canonical_bytes = canonical_cbor(payload)?;
    ed25519_verify(signature, &canonical_bytes, public_key)
}

/// Sync protocol envelope (example wire format)
#[derive(Serialize, Deserialize, Debug)]
pub struct SyncRequest {
    pub kind: String,           // Protocol discriminator
    pub request_id: String,     // UUIDv7 — idempotency key
    pub device_id: String,      // Sender identity
    pub cursor: String,         // Pagination cursor (monotonic, never backward)
    pub limit: u32,             // Page size
}

#[derive(Serialize, Deserialize, Debug)]
pub struct SyncResponse {
    pub request_id: String,     // Matches request (correlation)
    pub status: SyncStatus,
    pub deltas: Vec<SyncDelta>,
    pub next_cursor: String,    // For next page
    pub has_more: bool,         // Client loops until false
}

#[derive(Serialize, Deserialize, Debug)]
pub struct SyncDelta {
    pub operation: String,      // "create" | "update" | "delete"
    pub entity_type: String,    // Domain-specific
    pub entity: serde_json::Value,  // The payload
    pub signature: Vec<u8>,     // Detached Ed25519 over canonical CBOR of entity
}

/// Cursor safety invariants:
///   1. Cursor is monotonically increasing (never goes backward)
///   2. Client stores cursor persistently after each batch
///   3. On reconnect: send stored cursor → server returns deltas AFTER cursor
///   4. If cursor < GC horizon: server returns CURSOR_BELOW_GC → client must full-sync
///   5. Cursor update + state write MUST be atomic (same DB transaction)
```

**Why this specific shape:** L055 chain: Signature verification fails intermittently → sender and receiver produce different bytes for the same payload → serialization is non-deterministic (key ordering, whitespace) → **deepest root: "what bytes are signed" is ambiguous**. Fix: canonical CBOR with sorted keys produces identical bytes regardless of insertion order. Detached signature prevents "signing the signature" footgun.

---

### Pattern 15: Trust Tier Enforcement via Type System

**What it solves:** The entire category of "security bypass via misconfiguration." Different trust levels (hardware-backed, software-backed, session-only) must have structurally different capabilities — not flag-based differences.

**Source:** Vault §3.6 + §4.4 (Round 2)

```rust
/// YOUR_SYSTEM/src/trust.rs
///
/// Pattern: Trust tiers are different TYPES, not different flags.
/// Tier C (session-only) structurally CANNOT persist — the method doesn't exist.
/// This is L063: type system prevents the entire category of "session data persisted."

pub enum TrustTier { A, B, C }

/// Trait for platform-specific key storage.
/// Tier A: Secure Enclave / TEE (non-extractable)
/// Tier B: OS credential store / OPFS (software-backed, persistent)
/// Tier C: Memory only (session — no persistence methods)
pub trait PlatformKeyStore: Send + Sync {
    fn seal(&mut self, plaintext: Vec<u8>) -> Result<(), SystemError>;
    fn unseal(&self) -> Result<Vec<u8>, SystemError>;
    fn tier(&self) -> TrustTier;
}

/// Tier C: SessionKeySlot — structurally cannot persist.
/// seal() stores in memory. On process exit, gone.
/// There is no persist() method — the type doesn't have one.
pub struct SessionKeySlot {
    data: Option<Vec<u8>>,
}

impl PlatformKeyStore for SessionKeySlot {
    fn seal(&mut self, plaintext: Vec<u8>) -> Result<(), SystemError> {
        self.data = Some(plaintext);
        Ok(())
    }

    fn unseal(&self) -> Result<Vec<u8>, SystemError> {
        self.data.clone().ok_or_else(|| SystemError::new(
            "NO_KEY", "Session key not set — re-authenticate"
        ))
    }

    fn tier(&self) -> TrustTier { TrustTier::C }
}

/// Device lease TTL is tier-dependent (from config):
///   Tier A: 72h (hardware-backed → longer offline window)
///   Tier B: 8h  (software-backed → shorter)
///   Tier C: 1h  (session-only → ephemeral)
pub fn lease_ttl_for_tier(tier: &TrustTier, config: &SystemConfig) -> u64 {
    match tier {
        TrustTier::A => config.device_lease_ttl_secs_tier_a,
        TrustTier::B => config.device_lease_ttl_secs_tier_b,
        TrustTier::C => config.device_lease_ttl_secs_tier_c,
    }
}
```

**Why this specific shape:** L055 chain: Session data persisted to disk on untrusted device → code called persist() on session slot → session slot has persist() method with no-op implementation → **deepest root: trust tier is a flag, not a type — all tiers have the same interface**. Fix: Tier C type structurally lacks persist(). Calling it is a compile error, not a runtime no-op.

---

### Pattern 16: Acceptance Criteria Template

**What it solves:** The entire category of "security properties not tested." Each acceptance criterion is a test spec with exact setup, action, expected result, and verification method.

**Source:** Vault §5t (Round 7)

```markdown
### AC-[ID]: [Security Property Being Tested]

**Setup:**
1. [Exact precondition — device state, key state, connection state]
2. [Any specific configuration needed]

**Action:**
1. [Exact operation the test performs]
2. [With specific inputs/parameters]

**Expected Result:**
- [Exact error code or success state]
- [Exact user-visible message]
- [Exact system state after the action]

**Verification:**
- [How to confirm the expected result — not "it should work" but "run X, observe Y"]
- [Tool/command to use: valgrind, ASAN, network capture, log grep]

---

Example:

### AC-V01: SP3 High-Water Mark (Clock Rollback Prevention)

**Setup:**
1. Device stores encrypted data. Record HWM persisted in keystore.
2. OS clock manually rolled back 7 days.

**Action:**
1. System attempts to unlock with valid password.

**Expected Result:**
- Error code: E2004 (CLOCK_SKEW)
- Remediation: "Sync your device clock with network time"
- System remains locked

**Verification:**
- HWM comparison logs show: `effective_time = max(clock, hwm) = hwm` (hwm > rolled-back clock)
- No decrypted data accessible after rollback
```

**Why this specific shape:** L055 chain: Security property violated in production → property wasn't tested → no test specification existed → **deepest root: security properties are described in prose, not as testable specifications**. Fix: acceptance criteria are test specs with exact inputs, outputs, and verification methods. They can be directly translated to integration tests.

---

### Pattern 17: Rate Limiting (Token Bucket)

**What it solves:** The entire category of "per-connection resource exhaustion." Any system accepting requests from multiple clients needs per-client quotas to prevent one client from starving others.

**Source:** Server-Side Kernel Task 0430 (Round 15)

```rust
/// YOUR_SYSTEM/src/rate_limit.rs
///
/// Pattern: Per-connection token bucket with configurable refill rate.

use dashmap::DashMap;
use std::sync::atomic::{AtomicU32, AtomicU64, Ordering};

pub struct RateLimiter {
    buckets: DashMap<String, TokenBucket>,
    refill_rate: u32,  // Tokens per second (default: 60)
}

struct TokenBucket {
    tokens: AtomicU32,
    last_refill: AtomicU64,
}

impl RateLimiter {
    pub fn new(refill_rate: u32) -> Self {
        Self { buckets: DashMap::new(), refill_rate }
    }

    pub fn check_allowed(&self, client_id: &str) -> Result<(), SystemError> {
        let bucket = self.buckets.entry(client_id.to_string()).or_insert_with(|| {
            TokenBucket {
                tokens: AtomicU32::new(self.refill_rate),
                last_refill: AtomicU64::new(now_ms()),
            }
        });

        // Refill based on elapsed time
        let now = now_ms();
        let last = bucket.last_refill.load(Ordering::Relaxed);
        let elapsed_secs = ((now - last) / 1000) as u32;
        if elapsed_secs > 0 {
            let current = bucket.tokens.load(Ordering::Relaxed);
            let new_tokens = (current + elapsed_secs * self.refill_rate).min(self.refill_rate);
            bucket.tokens.store(new_tokens, Ordering::Relaxed);
            bucket.last_refill.store(now, Ordering::Relaxed);
        }

        // Consume one token
        let current = bucket.tokens.load(Ordering::Relaxed);
        if current > 0 {
            bucket.tokens.store(current - 1, Ordering::Relaxed);
            Ok(())
        } else {
            Err(SystemError::new("RATE_LIMITED", "Request rate limit exceeded"))
        }
    }
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as u64
}
```

### Pattern 18: Workspace-Scoped LRU Cache with TTL Eviction

**What it solves:** In-memory derived indexes (routing facts, subscription topologies, entity caches) accumulate entries for every workspace ever connected. Over days of multi-tenant traffic touching 10,000 workspaces, the daemon's RAM grows without bound → OOM.

**L055 chain:** OOM → unbounded index growth → no eviction → no workspace lifecycle tracking → no connection counting per workspace → **deepest root: derived caches have no concept of workspace liveness.**

```rust
pub struct SubscriptionIndex {
    by_type_workspace: HashMap<(String, String), HashSet<ClientId>>,
    clients: HashMap<ClientId, ClientContext>,
    routing_facts: HashMap<String, RoutingFacts>,
    topologies: HashMap<String, SubscriptionTopology>,
    /// Track connection count per workspace for eviction
    workspace_connection_counts: HashMap<WorkspaceId, usize>,
}

impl SubscriptionIndex {
    /// Called when a client disconnects
    fn on_client_disconnect(&mut self, client_id: &ClientId) {
        if let Some(ctx) = self.clients.remove(client_id) {
            // O(1) per subscription via reverse-index (Pattern 22)
            for key in &ctx.active_subscriptions {
                if let Some(set) = self.by_type_workspace.get_mut(key) {
                    set.remove(client_id);
                }
            }
            // Decrement workspace connection count
            if let Some(count) = self.workspace_connection_counts.get_mut(&ctx.workspace_id) {
                *count = count.saturating_sub(1);
                if *count == 0 {
                    // Spawn 15-minute TTL timer — if no new client connects, evict
                    let ws_id = ctx.workspace_id.clone();
                    tokio::spawn(async move {
                        tokio::time::sleep(Duration::from_secs(900)).await;
                        // Check count again — may have reconnected during TTL
                        evict_workspace_if_still_empty(ws_id).await;
                    });
                }
            }
        }
    }

    fn evict_workspace(&mut self, workspace_id: &str) {
        // Remove all subscription entries for this workspace
        self.by_type_workspace.retain(|(_, ws), _| ws != workspace_id);
        // Remove routing facts for this workspace's entities
        self.routing_facts.retain(|_, facts| facts.workspace_id != workspace_id);
        // Remove topology cache
        self.topologies.retain(|_, topo| topo.workspace_id != workspace_id);
        self.workspace_connection_counts.remove(workspace_id);
        // On next client connect, lazy-reload from EEAF (cold-start path)
    }
}
```

**Why this specific shape:** The in-memory SQLite retains all durable data — only DERIVED indexes are evicted. The 15-minute TTL prevents thrash (user briefly navigates away and returns). Memory is bounded to `O(active_workspaces)`, not `O(ever_seen_workspaces)`. On reconnect, the existing cold-start lazy-load path rebuilds indexes from EEAF data — no new code path needed.

**Source:** Reactive Daemon plan, Red Team Round 17 (Agent 1)

---

### Pattern 19: Temporal Cache Causality (Historical Routing Snapshot)

**What it solves:** During catch-up replay (client reconnects with `last_tx_id`), the live routing cache reflects the CURRENT state, not the state at the time each historical transaction was committed. Deleted entities have no routing facts in the live cache → historical deltas silently dropped → ghost entities immortalized on client.

**L055 chain:** Ghost entity → deletion delta dropped during replay → no routing facts found → entity already purged from live cache → **deepest root: using the live cache as authority for historical transactions is a temporal causality inversion.**

```rust
pub struct EntityChange {
    pub entity_id: String,
    pub entity_type: String,
    pub workspace_id: String,
    pub operation: EntityOp,
    pub property_changes: Vec<PropertyChange>,
    /// Frozen routing context at commit time.
    /// The MPSC DB Writer snapshots live routing_facts for this entity
    /// BEFORE serializing to the commit log. During last_tx_id catch-up
    /// replay, the Subscription Evaluator uses this embedded context
    /// instead of the live cache.
    ///
    /// None = entity had no dynamic routing scope (workspace-only).
    /// Some = entity had owner/mentioned scope at commit time.
    pub historical_routing_facts: Option<RoutingFacts>,
}

// In Subscription Evaluator:
fn route_entity_change(
    &self,
    change: &EntityChange,
    is_replay: bool,
) -> HashSet<ClientId> {
    let facts = if is_replay {
        // Use frozen snapshot — live cache may have evicted/updated
        change.historical_routing_facts.as_ref()
    } else {
        // Use live cache for real-time routing
        self.routing_facts.get(&change.entity_id)
    };
    // ... evaluate scope using facts
}
```

**Why this specific shape:** The historical routing facts are captured at commit time (when they're guaranteed correct) and embedded in the WriteSet itself. This means the commit log is fully self-contained — no external state needed for replay. The cost is a small increase in commit log size per entity change. The alternative (keeping ALL historical routing facts in memory) is unbounded.

**Source:** Reactive Daemon plan, Red Team Round 19 (Agent 1)

---

### Pattern 20: MPSC Edge Backpressure (`try_send` vs `send().await`)

**What it solves:** When the write queue is full, `send().await` blocks the calling Tokio task. Enough blocked tasks starve the entire executor — reads, pings, heartbeats, ALL connections deadlock. The system dies under load instead of shedding it.

**L055 chain:** Total deadlock → executor starvation → all tasks blocked on send → no tasks can complete to drain the queue → **deepest root: blocking on a full queue creates a deadlock cycle where the queue can never drain because the drainers are also blocked.**

```rust
// In dispatch.rs — WebSocket handler for ANY write operation:
fn handle_write(
    &self,
    envelope: Envelope,
    write_queue: &mpsc::Sender<WriteMessage>,
) -> Result<(), SdkError> {
    // CRITICAL: try_send, NEVER send().await
    // If queue is full, immediately return error — don't block
    match write_queue.try_send(WriteMessage::from(envelope)) {
        Ok(()) => Ok(()),
        Err(mpsc::error::TrySendError::Full(_)) => {
            // Immediate rejection — client retries with backoff
            Err(SdkError::new("SYSTEM_OVERLOAD",
                "Write queue at capacity. Retry with exponential backoff."))
        }
        Err(mpsc::error::TrySendError::Closed(_)) => {
            // DB Writer loop died — critical system error
            Err(SdkError::new("INTERNAL_ERROR",
                "Write subsystem unavailable"))
        }
    }
}

// Queue capacity from config:
// config.write_queue_capacity (default: 1,024)
// Shared across ALL write types: transact, fsm_dispatch, journal_append, schema_write
```

**Why this specific shape:** `try_send()` is the ONLY correct choice at the ingress boundary of a bounded queue in an async system. `send().await` creates a back-channel dependency: the sender needs the receiver to drain before it can proceed, but the receiver may need the sender's Tokio task to yield before IT can proceed. `try_send()` breaks this cycle by failing immediately — the HTTP/WebSocket handler returns `429`/`SYSTEM_OVERLOAD` and the client retries with backoff (Pattern 8).

**Source:** Server-Side Kernel plan (GAP R7-2), Reactive Daemon plan, Red Team Round 7

---

### Pattern 21: Transaction Size Guards

**What it solves:** A single `_transact` with 250,000 mutations forces ~2.5 seconds of synchronous SQLite B-Tree rebalancing on the single MPSC Writer thread. During this time, ALL other users' writes are globally stalled. One bulk operation DoS-es the entire system.

**L055 chain:** Global write stall → single Writer thread blocked → B-Tree rebalancing is O(N log N) → transaction too large → **deepest root: no size limit at ingress allows arbitrarily large transactions to monopolize the single-writer.**

```rust
// In dispatch.rs — validate BEFORE MPSC enqueue:

const MAX_MUTATIONS_PER_TRANSACT: usize = 5_000;     // from config
const MAX_ENTITY_WIDTH_BYTES: usize = 65_536;         // per-entity payload
const MAX_WS_MESSAGE_BYTES: usize = 65_536;           // WebSocket frame layer
const MAX_FSM_PAYLOAD_BYTES: usize = 8_192;           // FSM event payload

fn validate_transaction_size(payload: &TransactPayload) -> Result<(), SdkError> {
    if payload.mutations.len() > MAX_MUTATIONS_PER_TRANSACT {
        return Err(SdkError::new("PAYLOAD_TOO_LARGE",
            &format!("Transaction contains {} mutations (max {}). \
                      Chunk into batches of {}.",
                payload.mutations.len(),
                MAX_MUTATIONS_PER_TRANSACT,
                MAX_MUTATIONS_PER_TRANSACT)));
    }

    for mutation in &payload.mutations {
        let entity_bytes = serde_json::to_vec(&mutation)?;
        if entity_bytes.len() > MAX_ENTITY_WIDTH_BYTES {
            return Err(SdkError::new("ENTITY_TOO_LARGE",
                &format!("Entity {} is {} bytes (max {}).",
                    mutation.entity_id, entity_bytes.len(), MAX_ENTITY_WIDTH_BYTES)));
        }
    }

    Ok(())
}
```

**Why this specific shape:** The limit is enforced at ingress (dispatch layer), BEFORE the message enters the MPSC queue. This means the Writer thread never sees oversized transactions. 5,000 mutations per batch guarantees the Writer yields every ~50ms, preventing starvation. The error message includes the remediation hint (chunk into batches) — the client can self-correct without documentation.

**Source:** Reactive Daemon plan, Red Team Round 13 (Agent 1), RPN=720

---

### Pattern 22: Reverse-Index for O(1) Disconnect Cleanup

**What it solves:** On client disconnect, the system must remove the client from every subscription group it belongs to. Without a reverse-index, this requires scanning ALL `(entity_type, workspace_id)` keys to find sets containing this client — O(total_topologies). Mass disconnects (subway tunnel, load balancer restart) queue thousands of sequential scans, each holding exclusive locks → global deadlock.

**L055 chain:** Global deadlock during mass disconnect → O(total_topologies) per disconnect → no reverse-index → subscription structure only maps forward (topic → clients) → **deepest root: single-direction index forces global scan.**

```rust
pub struct ClientContext {
    pub client_id: ClientId,
    pub workspace_id: String,
    pub user_id: String,
    pub connected_at: Instant,
    pub ws_sender: SplitSink<WebSocketStream, Message>,
    /// Reverse-index: every (entity_type, workspace_id) key in
    /// `by_type_workspace` that this client is registered under.
    /// On disconnect: iterate ONLY this set (typically 5-10 entries),
    /// remove ClientId from each targeted HashSet — O(1) per entry.
    pub active_subscriptions: HashSet<(String, String)>,
}

// On subscribe:
fn subscribe(&mut self, client_id: ClientId, entity_type: &str, workspace_id: &str) {
    let key = (entity_type.to_string(), workspace_id.to_string());
    // Forward index: topic → clients
    self.by_type_workspace.entry(key.clone())
        .or_insert_with(HashSet::new)
        .insert(client_id);
    // Reverse index: client → topics (maintained in lockstep)
    if let Some(ctx) = self.clients.get_mut(&client_id) {
        ctx.active_subscriptions.insert(key);
    }
}

// On disconnect — O(subscriptions), NOT O(total_topologies):
fn on_disconnect(&mut self, client_id: &ClientId) {
    if let Some(ctx) = self.clients.remove(client_id) {
        for key in &ctx.active_subscriptions {
            if let Some(set) = self.by_type_workspace.get_mut(key) {
                set.remove(client_id); // O(1)
                if set.is_empty() {
                    self.by_type_workspace.remove(key);
                }
            }
        }
    }
}
```

**Why this specific shape:** Forward-only indexes are a recurring architectural anti-pattern. Any time you have a many-to-many relationship where you need to clean up one side, you need BOTH directions. The reverse-index is maintained in lockstep with the forward index (subscribe adds to both, unsubscribe removes from both) — no sync code, no drift, no eventual consistency. The cost is one extra `HashSet<(String, String)>` per client (typically 5-10 entries) — negligible vs the O(10,000) scan it replaces.

**Source:** Reactive Daemon plan, Red Team Round 19 (Agent 1)

---

### Pattern 23: TCP Kernel Parameter Hardening

**What it solves:** Two invisible TCP-level problems: (1) Dead connections (phone enters elevator, process SIGKILL'd) hold resources indefinitely — the daemon never detects the peer is gone. (2) Small CBOR deltas (~60 bytes) are buffered for 40ms by Nagle's algorithm — a 200x latency penalty that makes the system feel sluggish despite microsecond-level processing.

**L055 chain:** Sluggish feel + resource leak → TCP defaults wrong for WebSocket push → OS kernel optimizes for throughput (Nagle) and conserves probes (keepalive) → **deepest root: TCP defaults are tuned for bulk transfer, not low-latency bidirectional messaging.**

```rust
use socket2::Socket;

/// Called ONCE per WebSocket connection, BEFORE handing socket to tokio-tungstenite.
/// Uses socket2 crate to set TCP parameters — these are per-socket, NOT system-wide
/// sysctl. The daemon cannot assume root access or a pre-tuned host environment.
fn harden_tcp_socket(raw_fd: std::os::unix::io::RawFd) -> std::io::Result<()> {
    let socket = unsafe { Socket::from_raw_fd(raw_fd) };

    // 1. DISABLE NAGLE — send small packets immediately
    // Without this: 60-byte CBOR delta buffered for 40ms waiting for more data
    // With this: microsecond delta transmission
    socket.set_nodelay(true)?;

    // 2. ENABLE TCP KEEPALIVE with aggressive timers
    // Detects dead connections in 15 + (5 × 3) = 30 seconds maximum
    socket.set_keepalive(true)?;
    socket.set_tcp_keepidle(Duration::from_secs(15))?;   // First probe after 15s idle
    socket.set_tcp_keepintvl(Duration::from_secs(5))?;   // Subsequent probes every 5s
    socket.set_tcp_keepcnt(3)?;                           // 3 probes before declaring dead

    // Socket2 takes ownership — we need to NOT drop it (it would close the fd)
    std::mem::forget(socket);
    Ok(())
}
```

**Why this specific shape:** Both parameters MUST be set per-socket using `socket2`, before handing off to the async WebSocket library. System-wide sysctl requires root and affects unrelated processes. The 15/5/3 keepalive values detect dead connections in 30 seconds — aggressive enough to free resources quickly, conservative enough to avoid false positives on slow networks. `TCP_NODELAY` and keepalive are set in the SAME call — they are logically related (both tune the socket for low-latency bidirectional messaging) and should never be separated.

**Source:** Reactive Daemon plan, Red Team Rounds 17 + 20 (Agent 1), RPN=640

---

### Pattern 24: Scope Boundary Transitions

**What it solves:** When an entity crosses a subscription scope boundary (e.g., `owner_id` changes from user A to user B, or visibility changes from `"private"` to `"public"`), clients that should NOW see the entity don't have it in their cache, and clients that should NO LONGER see it still have a stale copy. Sending a raw `Updated` delta to a client that doesn't have the entity → `TypeError` crash (applying partial update to `undefined`).

**L055 chain:** Client crash → partial update to undefined → entity not in client cache → entity just entered client's scope → **deepest root: `Updated` semantics assume the client already has the entity, which is false during scope transitions.**

```rust
/// In Subscription Evaluator — after determining target clients for each EntityChange:
fn detect_boundary_transition(
    &self,
    change: &EntityChange,
    client: &ClientContext,
) -> EntityOp {
    if change.operation != EntityOp::Modified {
        return change.operation.clone();
    }

    let old_in_scope = self.was_in_scope_before(change, client);
    let new_in_scope = self.is_in_scope_now(change, client);

    match (old_in_scope, new_in_scope) {
        // Entity ENTERED this client's scope — rewrite as Created
        // Client needs full entity state, not a partial update
        (false, true) => EntityOp::Created,

        // Entity LEFT this client's scope — rewrite as Deleted
        // Client must remove the entity entirely
        (true, false) => EntityOp::Deleted,

        // Entity stayed in scope — normal update
        (true, true) => EntityOp::Modified,

        // Entity was and remains outside scope — skip (shouldn't reach here)
        (false, false) => EntityOp::Skip,
    }
}

fn was_in_scope_before(&self, change: &EntityChange, client: &ClientContext) -> bool {
    // Check old_value of scope-determining property in WriteSet
    // For owner scope: check if old owner_id matched this client's user_id
    // For workspace scope: entity was in client's workspace (always true if routed here)
    // Uses routing_facts + WriteSet old_value — O(1), no DB query
    // ...
}
```

**Why this specific shape:** The rewrite happens in the Subscription Evaluator BEFORE the delta is sent to the client. The client receives a semantically correct operation (`Created` with full state, or `Deleted`) and applies it with its existing logic — no special handling needed on the client side. Detection uses the WriteSet's `old_value` field and the routing facts cache — O(1) per entity, no database query.

**Source:** Reactive Daemon plan, Red Team Round 11 (Agent 1), RPN=720

---

### Pattern 25: Self-Healing Routing Cache

**What it solves:** Subscription topologies (`prop:subscription:topology`) are stored as EEAF data and cached in-memory for O(1) routing. When a topology is modified via `_transact` (e.g., changing scope from `"workspace"` to `"owner"`), the cache is stale until daemon restart. Privacy rule changes silently fail to take effect.

**L055 chain:** Privacy rule not enforced → stale topology in routing cache → cache not invalidated on write → **deepest root: the routing cache does not observe mutations to its own source data.**

```rust
/// In Subscription Evaluator — called for EVERY WriteSet batch:
fn self_heal_topology_cache(
    &mut self,
    writeset: &WriteSet,
) {
    for change in &writeset.entity_changes {
        for prop_change in &change.property_changes {
            if prop_change.property_id == "prop:subscription:topology" {
                // Topology itself was modified — update cache BEFORE
                // evaluating fan-out for this same WriteSet.
                // Order matters: if we evaluated first with the OLD topology,
                // the very WriteSet that changed the privacy rule would be
                // routed using the old (wrong) rule.
                if let Some(new_value) = &prop_change.new_value {
                    let topology: SubscriptionTopology = serde_json::from_value(
                        new_value.clone()
                    ).unwrap_or_default();
                    self.topologies.insert(
                        change.entity_type.clone(),
                        topology,
                    );
                } else {
                    // Property deleted — revert to default workspace scope (L083)
                    self.topologies.remove(&change.entity_type);
                }
            }
        }
    }
}
```

**Why this specific shape:** The cache is updated IN THE SAME PASS that processes the WriteSet, BEFORE evaluating fan-out. This means the very WriteSet that changes a privacy rule is routed using the NEW rule — zero window of stale enforcement. The evaluator dogfoods the WriteSet subscription mechanism to observe its own configuration changes. No separate invalidation channel, no restart required, no admin endpoint.

**Source:** Reactive Daemon plan, Red Team Round 6 (Agent 1), RPN=480

---

### Pattern 26: Real-Time Permission Revocation via WriteSet

**What it solves:** JWT-based auth has a TTL window (minutes to hours) where a revoked user retains live streaming access. Removing a user from a workspace via `_transact` updates the database, but the WebSocket connection — authenticated with a still-valid JWT — keeps pushing deltas.

**L055 chain:** Revoked user still receives data → WebSocket still open → JWT still valid → **deepest root: JWT expiry is the only revocation mechanism, but workspace membership can change faster than JWT TTL.**

```rust
/// In WebSocket handler — inspect EVERY incoming WriteSet batch:
fn check_permission_revocation(
    &self,
    writeset: &WriteSet,
    connection: &ConnectionContext,
) -> bool {
    for change in &writeset.entity_changes {
        // Detect deletion of workspace membership entities
        if change.operation == EntityOp::Deleted
            && change.entity_type == "type:workspace_member"
        {
            // Check if the deleted membership matches this connection's user
            for prop in &change.property_changes {
                if prop.property_id == "prop:core:user_id" {
                    if let Some(old_value) = &prop.old_value {
                        if old_value.as_str() == Some(&connection.user_id) {
                            // This user was just removed from this workspace
                            // Force-close WebSocket immediately
                            return true; // Caller sends 1008 Policy Violation
                        }
                    }
                }
            }
        }
    }
    false // No revocation detected
}

// In the broadcast drain loop:
if check_permission_revocation(&writeset, &conn_ctx) {
    conn_ctx.ws_sender.close(CloseFrame {
        code: CloseCode::Policy,  // 1008
        reason: "Workspace membership revoked".into(),
    }).await.ok();
    // Force-close within <50ms of commit
}
```

**Why this specific shape:** The WriteSet IS the revocation signal — no separate revocation channel needed. The check runs in the same broadcast loop that would deliver the delta, so it executes within milliseconds of the permission change being committed. This combines SP6 (two-lever revocation: access revocation = can't reconnect with JWT because membership check fails; permission revocation = existing connection force-closed via WriteSet inspection).

**Source:** Reactive Daemon plan, Red Team Round 7 (Agent 1), RPN=480

---

### Pattern 27: Pre-Delete Routing Metadata Capture

**What it solves:** When deleting an entity, the Subscription Evaluator needs `entity_type` and `workspace_id` to route the deletion delta to the correct clients. But after a SQL DELETE, the row is gone — and SQLite's `RETURNING` clause cannot JOIN across tables to fetch routing metadata from related tables.

**L055 chain:** Ghost entities on client → deletion delta silently dropped → evaluator has no routing metadata → entity already deleted from DB → **deepest root: SQLite `RETURNING` operates on the deleted row only, cannot join to metadata tables.**

```rust
/// In _transact SQL builder — EXCLUSIVELY for DELETE operations:
fn build_delete_with_predelete(
    &self,
    entity_id: &str,
    tx: &Transaction,
) -> Result<DeleteContext, SdkError> {
    // Step 1: Pre-read routing metadata BEFORE delete
    // This is the ONLY correct approach — RETURNING cannot join
    let routing = tx.query_row(
        "SELECT e.type_id, e.workspace_id \
         FROM entity e \
         WHERE e.entity_id = ?",
        [entity_id],
        |row| Ok(RoutingMetadata {
            type_id: row.get(0)?,
            workspace_id: row.get(1)?,
        }),
    )?;

    // Step 2: Execute the DELETE
    tx.execute("DELETE FROM entity WHERE entity_id = ?", [entity_id])?;
    tx.execute("DELETE FROM attribute_fact WHERE subject_id = ?", [entity_id])?;

    // Step 3: Build EntityChange with captured metadata
    Ok(DeleteContext {
        entity_id: entity_id.to_string(),
        entity_type: routing.type_id,
        workspace_id: routing.workspace_id,
        operation: EntityOp::Deleted,
    })
}
```

**Why this specific shape:** The pre-read is a SELECT inside the same transaction as the DELETE — guaranteed consistent (no TOCTOU race). The cost is one extra read per delete — acceptable because deletes are rare relative to creates/updates. This pattern applies to ANY system where deletion routing metadata lives in a different table than the deleted row. `RETURNING` is insufficient when metadata requires joins.

**Source:** Reactive Daemon plan, Red Team Round 7 (Agent 1), RPN=630

---

### Pattern 28: Canonical Write Authority (Ghost Mutation Rule)

**What it solves:** In a WebSocket-based system, the client that sends a write request might disconnect before the response arrives. If the server skips the write because `reply_channel.is_closed()`, canonical state is left un-updated — other subscribers never see the change.

**L055 chain:** State divergence across clients → write skipped → originator disconnected → **deepest root: conflating "can I send the response?" with "should I execute the write?" — these are independent concerns.**

```rust
// In DB Writer loop — the ghost mutation rule:

// EPHEMERAL operations (reads: query, find_entities_by_type):
// If requester disconnected, skip — result would be discarded anyway
if msg.reply.is_closed() && msg.is_ephemeral() {
    tracing::debug!("Skipping ephemeral operation — requester disconnected");
    continue;
}

// CANONICAL writes (fsm_dispatch, transact, schema_write):
// ALWAYS execute regardless of reply_channel state.
// Other subscribers (Tab B, iOS) need this write.
let result = execute_canonical_write(&db, &msg).await;

// Try to send response — if originator disconnected, log and continue
if msg.reply.send(result.clone()).is_err() {
    tracing::debug!(
        "{}: originator disconnected, canonical state written, response dropped",
        msg.kind
    );
}

// Fan out WriteSet regardless — ALL subscribers must observe the change
if let Ok(ref write_result) = result {
    if let Some(writeset) = &write_result.writeset {
        fan_out_writeset(writeset.clone());
    }
}
```

**Why this specific shape:** The distinction is between writes that produce canonical state (other observers need the result) and reads that produce ephemeral results (only the requester needs them). Canonical writes ALWAYS proceed because state consistency requires it. The response to the originator is best-effort — its failure is logged but doesn't affect the write. This is the ONLY correct behavior for a multi-subscriber system where the originator is one of many observers.

**Source:** Server-Side Kernel plan (GAP R8-G2), Reactive Daemon plan

---

### Pattern 29: Cascade Delete with Transaction Atomicity

**What it solves:** Entities that produce derived state (e.g., FSM state entities derived from FSM config entities) must be cleaned up when the parent is deleted. Without cascade delete, derived entities become orphans — consuming resources and potentially causing errors when the daemon tries to operate on state whose config no longer exists.

**L055 chain:** Orphaned state entity errors → derived entity exists without parent → parent deleted but child not → **deepest root: delete only targets the explicit entity, not its derived artifacts.**

```rust
/// In DB Writer — handle derived entity cleanup in SAME transaction:
fn execute_delete_with_cascade(
    &self,
    entity_id: &str,
    entity_type: &str,
    tx: &Transaction,
) -> Result<Vec<EntityChange>, SdkError> {
    let mut changes = Vec::new();

    // 1. Pre-read routing metadata (Pattern 27)
    let routing = self.pre_read_routing(entity_id, tx)?;

    // 2. Delete the primary entity
    tx.execute("DELETE FROM entity WHERE entity_id = ?", [entity_id])?;
    tx.execute("DELETE FROM attribute_fact WHERE subject_id = ?", [entity_id])?;
    changes.push(EntityChange {
        entity_id: entity_id.to_string(),
        entity_type: entity_type.to_string(),
        workspace_id: routing.workspace_id.clone(),
        operation: EntityOp::Deleted,
        property_changes: vec![],
        historical_routing_facts: None,
    });

    // 3. Delete derived entities in SAME transaction
    // e.g., FSM state entities derived from this FSM config
    let derived_ids: Vec<String> = tx.prepare(
        "SELECT entity_id FROM entity WHERE parent_entity_id = ?"
    )?.query_map([entity_id], |row| row.get(0))?
      .collect::<Result<_, _>>()?;

    for derived_id in derived_ids {
        let derived_routing = self.pre_read_routing(&derived_id, tx)?;
        tx.execute("DELETE FROM entity WHERE entity_id = ?", [&derived_id])?;
        tx.execute("DELETE FROM attribute_fact WHERE subject_id = ?", [&derived_id])?;
        changes.push(EntityChange {
            entity_id: derived_id,
            entity_type: derived_routing.type_id,
            workspace_id: derived_routing.workspace_id,
            operation: EntityOp::Deleted,
            property_changes: vec![],
            historical_routing_facts: None,
        });
    }

    // ALL deletes in one transaction — atomic commit
    Ok(changes)
}
```

**Why this specific shape:** Both the parent and all derived entities are deleted in the SAME SQLite transaction. If any step fails, the entire operation rolls back — no partial state where the config is deleted but orphaned state entities remain. Each derived deletion generates its own `EntityChange` in the WriteSet, so downstream subscribers (clients, caches) are notified of EVERY deletion, not just the parent.

**Source:** Server-Side Kernel plan, Reactive Daemon plan

---

### Pattern 30: Bounded Ring Buffer (`VecDeque` with Capacity)

**What it solves:** Event history, recent commit logs, and hot segment buffers need bounded in-memory storage. Unbounded `Vec` grows forever. `VecDeque` with `pop_back` on overflow provides O(1) insertion and O(1) eviction of the oldest entry — a bounded ring buffer without external crate dependencies.

**L055 chain:** OOM from unbounded history → no eviction → `Vec::push` never removes → **deepest root: `Vec` is an append-only data structure with no concept of capacity limits.**

```rust
/// Bounded ring buffer for recent events / commit log hot cache.
/// O(1) push, O(1) eviction, O(1) random access by index.
pub struct BoundedRing<T> {
    buffer: VecDeque<T>,
    capacity: usize,
}

impl<T> BoundedRing<T> {
    pub fn new(capacity: usize) -> Self {
        Self {
            buffer: VecDeque::with_capacity(capacity),
            capacity,
        }
    }

    /// Push an item. If at capacity, evict the oldest (front) entry.
    pub fn push(&mut self, item: T) {
        if self.buffer.len() >= self.capacity {
            self.buffer.pop_front(); // Evict oldest — O(1)
        }
        self.buffer.push_back(item); // Insert newest — O(1)
    }

    /// Iterate from oldest to newest
    pub fn iter(&self) -> impl Iterator<Item = &T> {
        self.buffer.iter()
    }

    /// Get items after a given sequence number for catch-up replay
    pub fn since(&self, seq: usize) -> impl Iterator<Item = &T>
    where T: HasSequence
    {
        self.buffer.iter().skip_while(move |item| item.sequence() <= seq)
    }

    pub fn len(&self) -> usize {
        self.buffer.len()
    }
}

// Usage — hot segment buffer for WebSocket catch-up:
let hot_buffer: BoundedRing<Arc<Vec<u8>>> = BoundedRing::new(10_000);
// On commit: hot_buffer.push(Arc::new(serialized_writeset));
// On reconnect: hot_buffer.since(client_last_tx_id) — serve from RAM, no disk read
```

**Why this specific shape:** `VecDeque` is a standard library type — no external dependency. `pop_front()` + `push_back()` gives FIFO semantics with O(1) for both operations (unlike `Vec` where `remove(0)` is O(n)). The hot buffer serves reconnecting clients from RAM instead of reading the commit log from disk — the most common case (brief disconnects) is the fastest path. Capacity is derived from expected reconnect window × writes/second.

**Source:** Reactive Daemon plan, Server-Side Kernel plan

---

### Pattern 31: Subscription Reconnect — 5-Step Historical-to-Live Handoff

**What it solves:** When a client reconnects after being offline, it must receive every event it missed without duplicates and without gaps. The naive approach (replay from cursor, then switch to live) has a race condition: events committed DURING the replay are missed because the client wasn't subscribed to the live stream yet.

**L055 chain:** Missed events on reconnect → events committed during replay window → client wasn't subscribed to live stream → subscribe happens AFTER replay → **deepest root: replay and live subscription are sequential instead of overlapping with dedup.**

```rust
/// 5-Step Historical-to-Live Handoff Protocol
///
/// Steps MUST execute in this exact order. Reordering creates event
/// loss (steps 1↔2 swapped) or duplicates (step 5 without dedup).

// Step 1: Subscribe to live stream FIRST — buffer events, don't deliver yet
let (live_tx, live_rx) = mpsc::channel::<WriteSet>(1024);
subscription_index.subscribe(client_id, filters, live_tx);
// Client is NOW receiving live events into buffer — but not consuming them yet

// Step 2: Capture journal cursor AFTER subscribing
// Any event committed after this cursor is guaranteed to arrive via live stream
let replay_cursor = journal.current_cursor().await;

// Step 3: Query historical events from client's last_tx_id to replay_cursor
// Use semaphore to bound concurrent historical queries (Pattern 3)
let _permit = historical_query_semaphore.acquire().await?;
let historical_pages = journal.query_range(
    client_last_tx_id,
    replay_cursor,
    PAGE_SIZE,  // 1000 events per page
).await?;

// Step 4: Stream historical pages to client
for page in historical_pages {
    client.send_historical_batch(page).await?;
}

// Step 5: Drain buffered live events WITH dedup filter
// Events between client_last_tx_id and replay_cursor may appear in BOTH
// historical results and live buffer — deduplicate by tx_id
let mut seen_tx_ids: HashSet<u64> = HashSet::new();
// Mark all historical tx_ids as seen
for page in &historical_pages {
    for ws in &page.writesets {
        seen_tx_ids.insert(ws.tx_id);
    }
}
// Now consume live buffer, skipping already-delivered events
while let Ok(live_event) = live_rx.try_recv() {
    if seen_tx_ids.insert(live_event.tx_id) {
        // First time seeing this tx_id — deliver
        client.send_live_delta(live_event).await?;
    }
    // else: duplicate from overlap window — skip
}
// Client is now fully caught up and receiving live events directly
```

**Why this specific shape:** The key insight is step 1 happening BEFORE step 2. By subscribing to the live stream first, any event committed after the subscription is guaranteed to arrive in the buffer. The replay cursor captured in step 2 marks the boundary. Events in the overlap window (between `client_last_tx_id` and `replay_cursor`) may appear in both the historical query AND the live buffer — the `HashSet` dedup in step 5 handles this. Without this ordering, events committed during the historical query are lost forever.

**Source:** SDK Protocol plan, Section 7 (Subscription Reconnect)

---

### Pattern 32: Full-Duplex Transport Abstraction

**What it solves:** Real systems need three communication modes simultaneously: (1) request/response (client sends query, server replies), (2) server push (server sends unsolicited events), (3) streaming (server sends multiple chunks for one request). Without a unified abstraction, each mode gets its own ad-hoc wiring — N protocols × M transports = N×M implementations.

**L055 chain:** N×M transport implementations → each mode wired separately → no shared abstraction → **deepest root: treating request/response, push, and streaming as fundamentally different protocols instead of configurations of one primitive.**

```rust
/// The transport primitive — all communication modes are configurations of this.
pub trait Transport: Send + Sync {
    /// Send a request, get exactly one response (unary RPC)
    async fn request(&self, envelope: Envelope) -> Result<Response, TransportError>;

    /// Send a request, get a stream of response chunks (streaming RPC)
    async fn request_stream(
        &self,
        envelope: Envelope,
    ) -> Result<Pin<Box<dyn Stream<Item = Result<ResponseChunk, TransportError>>>>, TransportError>;

    /// Register a handler for server-initiated push events
    fn on_push(&self, handler: Box<dyn Fn(PushEvent) + Send + Sync>);

    /// Connection lifecycle
    async fn connect(&self) -> Result<(), TransportError>;
    async fn disconnect(&self);
    fn is_connected(&self) -> bool;
}

/// Client-side multiplexer — correlates responses to pending requests
pub struct TransportMultiplexer {
    pending: DashMap<String, oneshot::Sender<Response>>,
    push_handlers: Vec<Box<dyn Fn(PushEvent) + Send + Sync>>,
}

impl TransportMultiplexer {
    /// Called when ANY message arrives from the server
    fn on_message(&self, msg: ServerMessage) {
        match msg {
            ServerMessage::Response { request_id, payload } => {
                // Correlate to pending request — O(1) lookup
                if let Some((_, tx)) = self.pending.remove(&request_id) {
                    let _ = tx.send(payload);
                }
            }
            ServerMessage::Push { kind, data } => {
                // Fan out to registered push handlers
                for handler in &self.push_handlers {
                    handler(PushEvent { kind: kind.clone(), data: data.clone() });
                }
            }
            ServerMessage::StreamChunk { request_id, chunk, is_final } => {
                // Route to stream consumer (bounded mpsc per active stream)
                self.route_chunk(request_id, chunk, is_final);
            }
        }
    }
}
```

**Why this specific shape:** One trait, three modes. Adding a new transport (WebSocket, HTTP/2, Unix domain socket, in-process channel) requires implementing ONE trait. Adding a new communication mode requires adding ONE method to the trait. The multiplexer handles `request_id` correlation — the transport implementation doesn't need to know about request/response pairing. Push events have no `request_id` — they're routed by `kind` to registered handlers.

**Source:** SDK Protocol plan, Section 5 (Transport Interface)

---

### Pattern 33: Daemon Discovery via Lockfile

**What it solves:** SDK clients need to find a running daemon instance. Without a discovery mechanism, each client must be manually configured with host/port — fragile, error-prone, and breaks when the daemon restarts on a different port.

**L055 chain:** Manual configuration → host/port hardcoded → daemon may restart on different port → **deepest root: no machine-readable discovery of running daemon instances.**

```rust
use std::fs;
use std::path::PathBuf;

/// Lockfile location: ~/.architect/daemon.lock
/// Contains JSON: { "pid": 12345, "port": 7878, "token": "...", "uds": "/tmp/architect.sock" }
#[derive(Serialize, Deserialize)]
pub struct DaemonLockfile {
    pub pid: u32,
    pub port: u16,
    pub token: String,         // Bearer token for non-UDS platforms
    pub uds: Option<String>,   // Unix domain socket path (None on Windows)
    pub started_at: u64,       // epoch ms — detect stale lockfiles
}

impl DaemonLockfile {
    pub fn path() -> PathBuf {
        dirs::home_dir().unwrap().join(".architect").join("daemon.lock")
    }

    /// Write lockfile with exclusive flock — prevents dual-daemon
    pub fn acquire() -> Result<Self, DaemonError> {
        let path = Self::path();
        let file = fs::OpenOptions::new()
            .create(true)
            .write(true)
            .open(&path)?;

        // Exclusive lock — fails immediately if another daemon holds it
        // This is the ONLY singleton enforcement mechanism
        flock(&file, FlockArg::LockExclusiveNonblock)
            .map_err(|_| DaemonError::AlreadyRunning)?;

        // Lock acquired — we are the singleton daemon
        // Write our connection details
        let lockfile = DaemonLockfile {
            pid: std::process::id(),
            port: pick_available_port(),
            token: generate_bearer_token(),
            uds: Self::uds_path(),
            started_at: now_ms(),
        };
        serde_json::to_writer(&file, &lockfile)?;
        Ok(lockfile)
    }

    /// SDK reads lockfile to discover daemon — no configuration needed
    pub fn discover() -> Result<Self, DiscoveryError> {
        let path = Self::path();
        let content = fs::read_to_string(&path)
            .map_err(|_| DiscoveryError::NoDaemon)?;
        let lockfile: DaemonLockfile = serde_json::from_str(&content)?;

        // Verify the daemon is actually alive (not a stale lockfile)
        if !process_exists(lockfile.pid) {
            return Err(DiscoveryError::StaleLockfile);
        }

        Ok(lockfile)
    }
}

// SDK connection priority:
// 1. Unix domain socket (if available) — OS-credential auth, no token needed
// 2. TCP localhost + bearer token — fallback for non-UDS platforms
```

**Why this specific shape:** `flock()` is the ONLY reliable cross-process singleton mechanism on Unix. PID files without `flock` are inherently racy (process dies, PID reused by OS). The lockfile doubles as the discovery mechanism — SDK reads it to find host/port/token without any configuration. UDS is preferred because the OS kernel authenticates the peer process (no spoofable bearer token needed). Bearer token fallback covers Windows and browser environments where UDS isn't available.

**Source:** SDK Protocol plan, Section 7 (Daemon Discovery)

---

### Pattern 34: ConnectionManager with Ref-Counting and SSR Mode Split

**What it solves:** Multiple components in the same application need connections to the same daemon. Without centralized management, each component opens its own connection — N components × M workspaces = N×M connections, exhausting the daemon's file descriptor limit. Additionally, SSR (server-side rendering) requires per-request connections (no shared state between requests), while client-side requires singleton connections (shared across components).

**L055 chain:** FD exhaustion → too many connections → each component opens its own → no connection sharing → **deepest root: no centralized connection lifecycle with ref-counting.**

```rust
pub struct ConnectionManager {
    mode: ConnectionMode,
    connections: DashMap<ConnectionKey, ManagedConnection>,
    close_debounce_ms: u64,  // from config (default: 5000ms)
}

#[derive(Clone, Copy)]
pub enum ConnectionMode {
    /// Client-side: one connection per daemon, shared across all components
    /// Ref-counted, debounced close on last unref
    Singleton,
    /// SSR: one connection per HTTP request, no sharing
    /// Closed immediately when request handler returns
    PerRequest,
}

struct ManagedConnection {
    transport: Arc<dyn Transport>,
    ref_count: AtomicUsize,
    close_timer: Option<JoinHandle<()>>,
}

impl ConnectionManager {
    /// Get or create a connection. Increments ref count.
    pub async fn acquire(&self, key: &ConnectionKey) -> Result<Arc<dyn Transport>, SdkError> {
        match self.mode {
            ConnectionMode::Singleton => {
                if let Some(mut conn) = self.connections.get_mut(key) {
                    // Cancel any pending close timer
                    if let Some(timer) = conn.close_timer.take() {
                        timer.abort();
                    }
                    conn.ref_count.fetch_add(1, Ordering::Relaxed);
                    return Ok(conn.transport.clone());
                }
                // Create new connection
                let transport = self.create_transport(key).await?;
                self.connections.insert(key.clone(), ManagedConnection {
                    transport: transport.clone(),
                    ref_count: AtomicUsize::new(1),
                    close_timer: None,
                });
                Ok(transport)
            }
            ConnectionMode::PerRequest => {
                // Always create fresh — no caching, no ref-counting
                self.create_transport(key).await
            }
        }
    }

    /// Release a connection. Decrements ref count.
    /// On last unref: start debounced close timer (not immediate).
    pub fn release(&self, key: &ConnectionKey) {
        if self.mode == ConnectionMode::PerRequest {
            self.connections.remove(key); // Immediate close
            return;
        }

        if let Some(mut conn) = self.connections.get_mut(key) {
            let prev = conn.ref_count.fetch_sub(1, Ordering::Relaxed);
            if prev == 1 {
                // Last consumer released — start debounce timer
                let key = key.clone();
                let debounce = self.close_debounce_ms;
                conn.close_timer = Some(tokio::spawn(async move {
                    tokio::time::sleep(Duration::from_millis(debounce)).await;
                    // If no one re-acquired during debounce, close
                    // (acquire() cancels this timer if called)
                }));
            }
        }
    }
}
```

**Why this specific shape:** The `ConnectionMode` enum makes the SSR/client split explicit at construction time — not detected via environment heuristics (`typeof window !== 'undefined'`). Heuristic detection fails in edge cases (Cloudflare Workers have `window`, React Native doesn't). The debounced close prevents thrash when React components unmount and remount during navigation — a 5-second window avoids closing and immediately reopening the same connection. Ref-counting ensures the connection stays alive as long as ANY component needs it.

**Source:** SDK Protocol plan, Section 8 (ConnectionManager Extraction)

---

### Pattern 35: Graceful Shutdown Sequence

**What it solves:** Ungraceful daemon shutdown causes three problems: (1) in-flight transactions are lost (partially committed), (2) clients receive `1006 Abnormal Closure` which triggers immediate reconnect storm, (3) TCP buffers may not flush, losing the last few WebSocket frames.

**L055 chain:** Data loss + reconnect storm → ungraceful shutdown → no ordered teardown → **deepest root: shutdown treated as instantaneous instead of as a multi-step protocol with ordering constraints.**

```rust
use tokio_util::sync::CancellationToken;

pub struct DaemonShutdown {
    cancel: CancellationToken,
    write_queue_tx: mpsc::Sender<WriteMessage>,
    db_writer_handle: JoinHandle<()>,
    active_connections: Arc<DashMap<ClientId, WebSocketSink>>,
}

impl DaemonShutdown {
    /// Ordered shutdown — steps MUST execute in this sequence.
    pub async fn graceful(self, deadline: Duration) {
        let deadline_instant = Instant::now() + deadline;

        // Step 1: Signal cancellation — stops new work from being accepted
        self.cancel.cancel();

        // Step 2: Broadcast 1001 Going Away to ALL connected clients
        // Clients that receive 1001 wait before reconnecting (no storm)
        // Clients that receive 1006 (abnormal) reconnect immediately
        for entry in self.active_connections.iter() {
            let _ = entry.value().close(CloseFrame {
                code: CloseCode::Away,   // 1001
                reason: "Server shutting down".into(),
            }).await;
        }

        // Step 3: Stop accepting new connections
        // (TCP listener dropped — OS resets new SYN packets)

        // Step 4: Wait for in-flight HTTP requests to complete
        // (bounded by deadline — don't wait forever)
        tokio::time::sleep_until(
            deadline_instant.min(Instant::now() + Duration::from_secs(10))
        ).await;

        // Step 5: Drop the MPSC Sender — closes the channel
        // DB Writer's `while let Some(msg) = rx.recv().await` loop
        // receives None and begins draining
        drop(self.write_queue_tx);

        // Step 6: Await DB Writer to finish draining remaining mutations
        // This ensures ALL enqueued writes are committed + fsynced
        match tokio::time::timeout(
            Duration::from_secs(30),
            self.db_writer_handle,
        ).await {
            Ok(Ok(())) => tracing::info!("DB Writer drained cleanly"),
            Ok(Err(e)) => tracing::error!("DB Writer panicked during drain: {e}"),
            Err(_) => tracing::warn!("DB Writer drain timed out after 30s"),
        }

        // Step 7: Close WebSocket sinks to flush TCP buffers
        // .close().await ensures the OS TCP stack transmits buffered frames
        for entry in self.active_connections.iter() {
            let _ = entry.value().close(CloseFrame {
                code: CloseCode::Away,
                reason: "Shutdown complete".into(),
            }).await;
        }

        tracing::info!("Graceful shutdown complete");
    }
}
```

**Why this specific shape:** The ordering is critical. Step 2 (broadcast 1001) MUST happen before step 5 (drop Sender) — otherwise the MPSC channel closes before clients are notified, producing 1006 Abnormal Closure and triggering reconnect storms. Step 5 (drop Sender) MUST happen before step 6 (await Writer) — dropping the Sender is what causes the Writer's `recv()` to return `None`, signaling it to drain and exit. Step 7 (close sinks) MUST happen last — TCP buffers need explicit flush to guarantee the final frames are transmitted.

**Source:** SDK Protocol plan, Section 13 (Task 0358 — Graceful Shutdown)

---

### Pattern 36: WAL Snapshot Isolation Awareness

**What it solves:** SQLite WAL mode gives each reader a snapshot of the database as-of the moment it started its transaction. A connection pool reusing connections means a reader may see stale data if its connection's snapshot predates a recent write. During historical replay (Pattern 31), a pooled connection might return results that are behind the Writer's most recent commit — causing the client to miss events.

**L055 chain:** Client misses events during replay → historical query returns stale results → pooled connection's WAL snapshot is behind → **deepest root: connection pool reuse preserves stale WAL snapshots across queries.**

```rust
/// WRONG: Reuse pooled connection for historical replay
async fn replay_historical_wrong(
    pool: &SqlitePool,
    from_tx: u64,
    to_tx: u64,
) -> Result<Vec<WriteSet>, SdkError> {
    let conn = pool.get().await?;  // May have stale WAL snapshot
    conn.query("SELECT * FROM commit_log WHERE tx_id BETWEEN ? AND ?",
        [from_tx, to_tx])  // May miss recent commits!
}

/// CORRECT: Fresh connection OR explicit snapshot refresh per query
async fn replay_historical_correct(
    pool: &SqlitePool,
    from_tx: u64,
    to_tx: u64,
) -> Result<Vec<WriteSet>, SdkError> {
    let conn = pool.get().await?;

    // Option A: Begin and immediately commit a transaction to refresh snapshot
    // This forces SQLite to acquire a new read snapshot of the WAL
    conn.execute_batch("BEGIN IMMEDIATE; COMMIT;")?;

    // Option B (preferred): Use a fresh connection not from pool
    // Guarantees snapshot is as-of connection open time
    let fresh_conn = SqliteConnection::open(&db_path)?;

    // Now query — snapshot reflects all committed writes
    fresh_conn.query(
        "SELECT * FROM commit_log WHERE tx_id BETWEEN ? AND ?",
        [from_tx, to_tx],
    )
}

// Configuration for read pool — document the WAL physics:
pub struct ReadPoolConfig {
    /// Maximum connections in the read pool.
    /// Each connection holds a WAL snapshot that may become stale.
    pub pool_size: u32,          // default: 16

    /// Milliseconds to wait for writer lock before failing.
    /// Handles brief contention when reader needs snapshot refresh.
    pub busy_timeout_ms: u32,    // default: 5000

    // INVARIANT: For historical replay queries, ALWAYS refresh the
    // WAL snapshot before querying. Stale snapshots silently return
    // incomplete results — no error, no warning, just missing rows.
}
```

**Why this specific shape:** WAL snapshot staleness is invisible — the query succeeds, returns valid data, but the data is incomplete. There's no error to catch. The fix is either explicit snapshot refresh (`BEGIN IMMEDIATE; COMMIT;`) or using a fresh connection. This is a Physics property of SQLite's WAL implementation — any system using connection pools with WAL mode is susceptible. The `busy_timeout` setting handles the brief contention when the reader acquires a fresh snapshot while the Writer is mid-commit.

**Source:** SDK Protocol plan, Section 7 (WAL Snapshot Isolation Physics)

---

### Pattern 37: Keyed MAC for Handle Anonymization

**What it solves:** Handle tokens (opaque references to secrets) must not leak the name of the secret they reference. If handles contain a hash of the secret name (e.g., `SHA-256("GITHUB_TOKEN")`), an attacker who observes handles can run a dictionary attack against common secret names and identify which secrets exist — even without accessing the secret values.

**L055 chain:** Secret enumeration → dictionary attack on handle hashes → hash is deterministic for known inputs → secret names are low-entropy (predictable patterns like `*_API_KEY`, `*_TOKEN`) → **deepest root: unkeyed hash of low-entropy input is reversible via dictionary.**

```rust
use blake3;

/// Handle token — opaque reference to a secret in the vault.
/// The MAC is keyed with a per-device secret derived from the KEK,
/// making it indistinguishable from random even for known secret names.
pub struct HandleToken {
    /// BLAKE3 keyed MAC of (secret_name || vault_id)
    /// NOT a hash — keyed MACs are unforgeable without the key
    mac: [u8; 32],
    /// Generation counter — incremented on secret rotation
    /// Allows clients to detect stale handles without re-querying
    generation: u64,
}

impl HandleToken {
    /// Create a handle token for a secret.
    /// The key is derived from the device's KEK — per-device uniqueness
    /// means the same secret name produces different handles on different devices.
    pub fn create(
        secret_name: &str,
        vault_id: &str,
        handle_key: &[u8; 32],  // HKDF-derived from KEK, salt=device_id
        generation: u64,
    ) -> Self {
        // Keyed MAC — NOT hash. Without handle_key, the output
        // is indistinguishable from random. Dictionary attack requires
        // the key, which is derived from KEK (never leaves the device).
        let mut hasher = blake3::Hasher::new_keyed(handle_key);
        hasher.update(secret_name.as_bytes());
        hasher.update(b"|"); // domain separator
        hasher.update(vault_id.as_bytes());
        let mac = hasher.finalize();

        Self {
            mac: *mac.as_bytes(),
            generation,
        }
    }

    /// Verify a handle matches a secret name (used by vault internally)
    pub fn matches(&self, secret_name: &str, vault_id: &str, handle_key: &[u8; 32]) -> bool {
        let expected = Self::create(secret_name, vault_id, handle_key, self.generation);
        // Constant-time comparison — prevents timing side-channel
        constant_time_eq(&self.mac, &expected.mac)
    }
}
```

**Why this specific shape:** BLAKE3 keyed MAC (not SHA-256 hash, not HMAC) because: (1) keyed MACs are unforgeable without the key — an attacker observing all handles cannot determine which secret names they correspond to, (2) the key is per-device (derived from KEK + device_id salt) so the same secret name produces different handles on different devices — no cross-device correlation, (3) BLAKE3 is faster than SHA-256 and provides keyed MAC as a first-class mode (not bolted on like HMAC). The `generation` counter allows handle invalidation on secret rotation without re-deriving all handles.

**Source:** Vault plan, Section 5h (HandleToken), Red Team Round 4

---

### Pattern 38: Server-Side Actor Identity Injection

**What it solves:** In any authenticated API, the client must not be able to self-assert its identity. If the request payload includes an `actor_id` field that the client provides, a malicious client can impersonate any user by sending a different `actor_id`. All audit trail, access control, and rate limiting based on `actor_id` becomes bypassable.

**L055 chain:** Identity spoofing → audit trail forged → client-provided `actor_id` trusted → **deepest root: the request schema includes a field (`actor_id`) that should be server-derived from authentication context, not client-provided.**

```rust
/// In dispatch.rs — ingress layer for ALL authenticated operations:

pub struct SessionContext {
    pub user_id: String,        // From verified JWT claims
    pub workspace_id: String,   // From verified JWT claims
    pub device_id: String,      // From verified JWT claims
    pub session_id: String,     // From connection context
}

fn inject_actor_identity(
    mut payload: serde_json::Value,
    session: &SessionContext,
) -> serde_json::Value {
    // OVERWRITE any client-provided actor_id — the client's claim is irrelevant
    // The JWT is the ONLY source of identity truth
    payload["actor_id"] = serde_json::Value::String(session.user_id.clone());

    // Also inject workspace_id from session — prevent cross-workspace access
    payload["workspace_id"] = serde_json::Value::String(session.workspace_id.clone());

    payload
}

// In the request handler — called BEFORE any business logic:
async fn handle_request(
    envelope: Envelope,
    session: &SessionContext,
) -> Result<Response, SdkError> {
    // Step 1: Inject server-side identity (NEVER trust client)
    let payload = inject_actor_identity(envelope.payload, session);

    // Step 2: Validate (Pattern 12 — data integrity guards)
    validate_payload(&payload)?;

    // Step 3: Route to handler with guaranteed-authentic identity
    route_to_handler(envelope.kind, payload).await
}

// The CLIENT request schema has NO actor_id field:
// { "kind": "fsm_dispatch", "fsm_id": "btn", "event": { "kind": "CLICK" } }
//
// The SERVER injects it before processing:
// { "kind": "fsm_dispatch", "fsm_id": "btn", "event": { "kind": "CLICK" },
//   "actor_id": "user:abc123", "workspace_id": "ws:genesis" }
//
// The actor_id in the persisted record is ALWAYS server-injected.
// Audit trails are unforgeable by construction.
```

**Why this specific shape:** The identity injection happens at the ingress layer — the FIRST thing that touches the payload after authentication. By the time business logic sees the payload, `actor_id` is guaranteed authentic. The client request schema deliberately OMITS `actor_id` — it's not that the server ignores the client's value, it's that the field doesn't exist in the client's schema. This makes spoofing structurally impossible: there's no field to forge. Combined with SP8 (secure by default), the API shape itself prevents the insecure path.

**Source:** Server-Side Kernel plan, Section 5 (Actor Identity Injection)

---

### Pattern 39: Registry-First Routing (Extensible Dispatch)

**What it solves:** When adding a new handler type (reducer, processor, plugin), developers must update both the registry AND the dispatch router. Forgetting the router update means the new handler silently never routes — no compile error, no runtime error, just "nothing happens." This is the entire category of "forgot to update the router" bugs.

**L055 chain:** New handler type not routing → dispatch `match` doesn't have an arm for it → dispatch and registry are separate sources of truth → **deepest root: the dispatch router is a hardcoded match statement that exists alongside the registry, creating dual paths.**

```rust
// In dispatch.rs handle_write():

// CORRECT: Registry check FIRST with hard return — no fallthrough
if let Some(reducer) = ctx.reducer_registry.get(envelope.kind.as_str()) {
    // ALL reducer-backed kinds handled here — no direct match arm elsewhere
    return write_queue
        .try_send_reducer(envelope, reducer)
        .map_err(|_| SdkError::system_overload());
}

// Non-reducer writes (transact, journal_append, schema_write) handled below
// These are FIXED protocol kinds — they will never be extensible
match envelope.kind.as_str() {
    "transact" => handle_transact(envelope, &ctx).await,
    "journal_append" => handle_journal(envelope, &ctx).await,
    "schema_write" => handle_schema_write(envelope, &ctx).await,
    _ => Err(SdkError::unknown_kind(envelope.kind)),
}

// Registry type — built once at daemon startup, immutable at runtime:
// KernelReducerRegistry: HashMap<&'static str, Arc<dyn KernelReducer>>
```

**Why this specific shape:** The registry check comes FIRST with a hard `return`. This is L063 structural elimination: one architectural property (registry-first with hard return, no fallthrough) makes it structurally impossible to forget routing a registered handler. Adding a new reducer = one `registry.insert()` call. Zero changes to dispatch code. The fixed `match` below only handles protocol-level kinds that will never be extensible — they are Physics, not Society.

**Source:** Server-Side Kernel plan, Task 0430 Deliverable #0 routing spec

---

### Pattern 40: In-Process Daemon Bootstrap (Direct Host Reactive Bridge)

**What it solves:** Mobile hosts (iOS staticlib, Android cdylib) that link Rust directly via FFI lack a daemon process. Without a daemon, they have no reactive WriteSet subscription — state changes on other devices never arrive. The gap: bridge hosts run the full daemon (zero work), but direct hosts miss the entire reactive pipeline.

**L055 chain:** Direct host doesn't receive state updates → no reactive subscription → no daemon process → **deepest root: the host links Rust as a library, not as a daemon binary. The daemon's subscription infrastructure (MPSC writer, broadcast channel, WebSocket push) doesn't exist in-process.**

```rust
// In hosts/ios/src/lib.rs (or hosts/android/src/lib.rs):

/// Boot an in-process daemon within the host binary.
/// This gives direct hosts the same reactive capabilities as bridge hosts.
pub fn boot_in_process_daemon(
    db_path: &str,
    config: DaemonConfig,
) -> Result<InProcessDaemon, BootError> {
    // 1. Initialize SQLite + WAL mode
    let db = open_database(db_path)?;

    // 2. Build the write pipeline (MPSC → DB Writer → broadcast)
    let (write_tx, write_rx) = tokio::sync::mpsc::channel(config.write_queue_capacity);
    let (broadcast_tx, _) = tokio::sync::broadcast::channel(config.broadcast_capacity);

    // 3. Start DB Writer loop (Pattern 10: group commit)
    let writer_handle = tokio::spawn(db_writer_loop(write_rx, broadcast_tx.clone(), db));

    // 4. Transport: in-process channel (zero serialization overhead)
    //    NOT Unix socket — same process, no need for IPC boundary
    let (request_tx, request_rx) = tokio::sync::mpsc::channel(256);

    // 5. Start dispatch loop
    let dispatch_handle = tokio::spawn(dispatch_loop(request_rx, write_tx, config));

    Ok(InProcessDaemon {
        request_tx,           // Send requests (same as WebSocket would)
        broadcast_rx: broadcast_tx.subscribe(),  // Receive WriteSets
        _writer: writer_handle,
        _dispatch: dispatch_handle,
    })
}
```

**Why this specific shape:** In-process channel (not Unix socket) because there's no IPC boundary — same process, zero serialization overhead. The daemon's internal pipeline (MPSC → Writer → broadcast) is identical to the external daemon. One reactive model across ALL hosts: web (WebSocket), bridge (TCP to VM daemon), direct (in-process channel). The `InProcessDaemon` struct exposes the same `broadcast_rx` that WebSocket clients get — host code subscribes to WriteSets identically regardless of transport.

**Source:** Server-Side Kernel plan, Tasks 0432/0434 (R15 RPN=640 P0 closure)

---

### Pattern 41: Batch Broadcast (Channel Saturation Prevention)

**What it solves:** Under burst load (e.g., 5,000 FSM dispatches/sec), individual `tx.send()` calls flood the broadcast channel (capacity=16). Each send is a separate wake of all receivers. N sends = N wakes = N channel slots consumed. If sends outpace consumption, the channel saturates and lagged receivers get dropped.

**L055 chain:** Broadcast channel saturates → receivers lag → get dropped → **deepest root: each write produces one broadcast message. Under burst load, O(writes) messages exceed O(capacity) slots.**

```rust
// In db_writer_loop — after group commit (Pattern 10):

// WRONG: Individual broadcast per write
for write_set in batch_results.iter() {
    let _ = broadcast_tx.send(write_set.clone()); // N sends for N writes
}

// CORRECT: Batch broadcast — ONE message for entire batch
let batch: Arc<Vec<(WriteSet, Bytes)>> = Arc::new(
    batch_results
        .into_iter()
        .map(|(ws, cbor)| (ws, cbor))
        .collect()
);
// ONE send, ONE wake, ONE channel slot — regardless of batch size
let _ = broadcast_tx.send(batch);

// Receivers unpack the batch:
// while let Ok(batch) = broadcast_rx.recv().await {
//     for (write_set, cbor_bytes) in batch.iter() {
//         evaluate_subscriptions(write_set, cbor_bytes);
//     }
// }
```

**Why this specific shape:** `Arc<Vec<...>>` wraps the batch so the broadcast send is O(1) — one pointer copy per receiver, not N clones. The batch is immutable (Arc, not Arc<Mutex>) so receivers process without contention. This converts O(writes) channel messages into O(batches) — where batch count is determined by group commit frequency (Pattern 10), not write frequency. Combined with Pattern 10's fsync amortization, this means 5,000 writes/sec = ~25 batches/sec (at 200 fsyncs/sec) = 25 broadcast sends, not 5,000.

**Source:** Server-Side Kernel plan, R18 (RPN=504, P0), §6 Performance Contract

---

### Pattern 42: Multi-Device Provisioning Protocol (ECDH + Sponsor Attestation)

**What it solves:** Bootstrapping a new device into a shared-secret trust graph without a centralized provisioning server, while preventing device takeover. The new device needs the KEK (to decrypt credential envelopes), but KEK can't transit the network in plaintext.

**L055 chain:** New device can't decrypt secrets → needs KEK → KEK can't be sent over network → **deepest root: no secure channel exists between devices without pre-shared secrets. ECDH creates one from nothing.**

```
Step 1: Device B generates ephemeral keypair
  b_signing_key = Ed25519::generate()        // identity key, stays forever
  b_ephemeral   = X25519::generate()         // DH key, used once then zeroized

Step 2: Device B displays QR code (out-of-band — camera scan, NOT network)
  QR = { device_id, signing_public_key, ephemeral_public_key,
         trust_tier, relay_mailbox }

Step 3: Device A (sponsor) scans QR, derives shared secret
  a_ephemeral     = X25519::generate()
  shared_secret   = X25519_DH(a_ephemeral, b_ephemeral_pub)
  provisioning_key = HKDF-SHA256(
    ikm  = shared_secret,
    salt = b_device_id || a_device_id,
    info = "architect-vault-provision-v1"
  )
  // Encrypt KEK seed + device lease + trust graph snapshot
  encrypted = AES-256-GCM-Encrypt(provisioning_key, payload)
  signature = Ed25519_Sign(a_signing_key, payload)
  // Send to relay mailbox (one-time-use, 5-min TTL)

Step 4: Device B receives, decrypts, verifies
  shared_secret   = X25519_DH(b_ephemeral, a_ephemeral_pub)
  provisioning_key = HKDF-SHA256(same params)
  payload = AES-256-GCM-Decrypt(provisioning_key, encrypted)
  Ed25519_Verify(sponsor_public_key, payload, signature) → MUST pass
  // Verify lease is for THIS device: lease.device_id == b_device_id

Step 5: Device B STILL requires user password (prevents device takeover)
  b_password = prompt_user()
  b_mk = Argon2id(b_password, b_salt, m=64MiB, t=3, p=4)
  // Re-wrap KEK with local MK for local storage
  PlatformKeyStore::seal(AES-256-GCM-Encrypt(b_mk, kek_seed), b_salt)

Step 6: Zeroize all ephemeral material
  zeroize(b_ephemeral, a_ephemeral, shared_secret, provisioning_key)
```

**Why this specific shape:** Three security invariants combine: (1) ECDH via ephemeral X25519 creates a secure channel without pre-shared secrets — forward secrecy guaranteed by ephemeral keys. (2) Sponsor signs the payload with Ed25519 — Device B verifies against the trust graph, preventing MITM even if QR is intercepted. (3) Password still required at Step 5 — physical access to QR alone doesn't grant vault access. The relay mailbox is a "dumb pipe" — one-time-use, 5-minute TTL, never sees plaintext. Applicable to any multi-device E2EE system (encrypted messaging, collaborative docs, team password managers).

**Source:** Vault plan, Section 5k (Device Provisioning Protocol)

---

### Pattern 43: Key Hierarchy (MK → KEK → DEK Wrapping Chain)

**What it solves:** Password change requires re-encrypting all secrets. With flat encryption (one key encrypts everything), changing the password means re-deriving the key and re-encrypting every secret — O(secrets). With thousands of credentials, this is slow and error-prone.

**L055 chain:** Password change is O(secrets) → every secret encrypted directly by password-derived key → no indirection layer → **deepest root: flat key architecture couples password derivation to data encryption. Indirection (DEK wrapped by KEK wrapped by MK) decouples them.**

```
User Password
      |
      v (KDF: Argon2id, m=64MiB, t=3, p=4)
Master Key (MK) — never stored, lives only in RAM during session
      |
      v (AES-256-GCM wrap)
Key Encryption Key (KEK) — sealed in platform secure storage
      |                     (Keychain/Keystore/DPAPI/OPFS)
      v (AES-256-GCM wrap, per-secret)
Data Encryption Key (DEK) — one per credential envelope
      |
      v (AES-256-GCM encrypt)
Credential ciphertext — stored as EEAF entity, synced as opaque blob
```

```rust
pub struct VaultItemEnvelope {
    pub item_id: String,           // EEAF entity ID
    pub wrapped_dek: Vec<u8>,      // KEK-wrapped DEK (AES-256-GCM)
    pub dek_nonce: [u8; 12],       // Nonce for DEK wrapping
    pub ciphertext: Vec<u8>,       // DEK-encrypted secret payload
    pub ct_nonce: [u8; 12],        // Nonce for secret encryption
    pub signature: Vec<u8>,        // Ed25519 detached signature (SP4)
    pub version: u64,              // Monotonic, for sync conflict resolution
}

// Password change = re-wrap KEK only (O(1)):
fn change_password(old_pw: &str, new_pw: &str, salt: &[u8; 16]) -> Result<()> {
    let old_mk = argon2id_derive(old_pw, salt)?;
    let kek = aes_gcm_decrypt(&old_mk, &stored_wrapped_kek)?;  // Unwrap with old
    let new_mk = argon2id_derive(new_pw, salt)?;
    let new_wrapped_kek = aes_gcm_encrypt(&new_mk, &kek)?;     // Re-wrap with new
    platform_keystore::seal(new_wrapped_kek)?;                   // Store
    // ZERO secrets touched. ZERO DEKs re-wrapped. O(1).
    Ok(())
}
```

**Why this specific shape:** Three levels, each with a distinct role: MK (password-derived, ephemeral) → KEK (device-bound, persistent) → DEK (per-secret, synced). Password change touches only the MK→KEK wrapping — O(1). Key rotation touches only KEK→DEK wrapping for affected secrets — O(rotated), not O(all). Device provisioning transfers the KEK seed — one value, not N secrets. Each level is independently rotatable without affecting the others. This is the Bitwarden/1Password architecture — proven at scale across billions of credentials.

**Source:** Vault plan, Sections 4.3-4.4, Constraint #6

---

### Pattern 44: Offline Password Change (XOR Mask — Keybase Pattern)

**What it solves:** In a multi-device E2EE system, changing the password on Device A must eventually allow Device B to decrypt with the new password — even if Device B is offline during the change. The server must mediate this without ever knowing any device's encryption key.

**L055 chain:** Offline device can't decrypt after password change → server can't re-encrypt (zero-knowledge) → **deepest root: the server needs to transform encrypted material without knowing the plaintext. XOR is commutative — `(k XOR c_old) XOR (c_old XOR c_new) = k XOR c_new` — enabling server-side transformation without decryption.**

```
Setup (password P_old):
  k_d = random device encryption key (stays local, never leaves device)
  c = scrypt(P_old)
  s = k_d XOR c           ← server stores this "mask"

Password change (P_old → P_new):
  Device A computes: c_old = scrypt(P_old), c_new = scrypt(P_new)
  Device A sends delta = c_old XOR c_new to server
  Server updates ALL device masks: s_B_new = s_B_old XOR delta
  (Server never knew k_d_B, still doesn't)

When Device B comes online:
  Fetches updated s_B_new
  Prompted for new password → c_new = scrypt(P_new)
  k_d_B = s_B_new XOR c_new  ← works correctly

Math proof:
  s_B_new = s_B_old XOR delta
          = (k_d_B XOR c_old) XOR (c_old XOR c_new)
          = k_d_B XOR c_new     ← XOR is commutative + associative
```

**Why this specific shape:** XOR's algebraic properties (commutative, associative, self-inverse) are the Physics that make this work. The server applies the delta blindly — it transforms the mask without knowing the device key. No round-trip required from Device B. No server-side decryption. The delta itself reveals nothing about either password (both are KDF-derived, high-entropy). This pattern applies to any E2EE system where credential rotation must propagate to offline devices without server knowledge.

**Source:** Vault plan, Section 4.6 (Keybase XOR Mask Pattern)

---

### Pattern 45: Zero-Knowledge Sync (Opaque Blob Store)

**What it solves:** In any E2EE system, the sync server must store and relay encrypted data without being able to decrypt, modify, or even infer the contents. If the server performs ANY cryptographic operation, server compromise exposes keys. The server must be a "dumb pipe."

**L055 chain:** Server compromise exposes secrets → server can decrypt → server holds key material → **deepest root: the sync architecture gives the server cryptographic capabilities it doesn't need. Zero-knowledge means the server stores `{id, version, ciphertext}` only.**

```
Client                              Server
  |                                   |
  |-- encrypt(secret, DEK) --------->|
  |   wrap(DEK, KEK) --------------->|
  |   sign(envelope, device_key) --->|  Server stores:
  |                                   |    { item_id, version, ciphertext,
  |                                   |      wrapped_dek, signature }
  |                                   |  Server CANNOT:
  |                                   |    - decrypt ciphertext (no DEK)
  |                                   |    - unwrap DEK (no KEK)
  |                                   |    - forge signature (no device key)
  |                                   |    - infer secret type or content
  |                                   |
  |<-- sync delta (opaque blobs) ----|  Server relays encrypted blobs
  |                                   |  unchanged. Zero crypto operations.
  |   verify(signature) ------------>|
  |   unwrap(DEK, KEK) ------------>|  All crypto happens CLIENT-SIDE
  |   decrypt(ciphertext, DEK) ---->|  in compiled Rust/WASM (SP1)
```

```rust
// Server-side: ONLY stores and relays opaque bytes
pub struct SyncEnvelope {
    pub item_id: String,
    pub version: u64,         // Monotonic, for conflict resolution (LWW)
    pub ciphertext: Vec<u8>,  // Opaque — server never inspects
    pub metadata: Vec<u8>,    // Opaque — server never inspects
    pub signature: Vec<u8>,   // Detached Ed25519 (SP4) — server can't forge
}

// Server sync endpoint — note: ZERO crypto operations
async fn handle_sync(
    cursor: u64,
    db: &Database,
) -> Vec<SyncEnvelope> {
    // SELECT * FROM sync_items WHERE version > cursor ORDER BY version
    db.query_after_cursor(cursor).await
}
```

**Why this specific shape:** The server's capability surface is minimal (SP9): store bytes, serve bytes, track version cursors. It cannot decrypt (no keys), forge (no signing key), replay (monotonic cursors + SP3 HWM), or tamper (detached signature verified client-side). Server compromise yields only encrypted ciphertext — useless without KEK. This is the Standard Notes / Proton Drive / Signal architecture. Applicable to any system requiring server-side storage without server-side access: encrypted documents, photos, chat history, credentials.

**Source:** Vault plan, Section 4.7, Non-Negotiable Invariant #2

---

### Pattern 46: KDF Parameter Binding (Downgrade Prevention)

**What it solves:** A server (or MITM) coerces the client into using a weaker KDF by indicating "use PBKDF2 with 1,000 iterations" instead of "use Argon2id with 64MiB memory." ETH Zurich 2026 research found 25 such attacks across Bitwarden, LastPass, and Dashlane where backward compatibility allows algorithm downgrade.

**L055 chain:** Attacker brute-forces password → KDF was weak → client used weak parameters → **deepest root: KDF parameters are negotiated at runtime, not bound to the ciphertext. The server can suggest weaker parameters and the client obeys.**

```rust
/// KDF parameters stored WITH the wrapped key — not negotiated at runtime.
/// Client MUST use these exact params. No fallback. No "try weaker if this fails."
pub struct WrappedKek {
    pub ciphertext: Vec<u8>,              // AES-256-GCM encrypted KEK
    pub nonce: [u8; 12],                  // GCM nonce
    pub salt: [u8; 16],                   // KDF salt
    pub kdf: KdfParams,                   // BOUND to this ciphertext
}

pub enum KdfParams {
    Argon2id {
        memory_mib: u32,   // e.g., 64
        iterations: u32,   // e.g., 3
        parallelism: u32,  // e.g., 4
    },
    // No PBKDF2 variant. No scrypt variant. SP5: zero fallback.
    // If a new KDF is needed, add a variant + migration path.
    // NEVER silently downgrade to a weaker algorithm.
}

fn unwrap_kek(wrapped: &WrappedKek, password: &str) -> Result<[u8; 32], VaultError> {
    let mk = match &wrapped.kdf {
        KdfParams::Argon2id { memory_mib, iterations, parallelism } => {
            argon2id_derive(password, &wrapped.salt, *memory_mib, *iterations, *parallelism)?
        }
        // No default case. No "try PBKDF2 if Argon2 fails." No fallback.
    };
    aes_gcm_decrypt(&mk, &wrapped.nonce, &wrapped.ciphertext)
        .map_err(|_| VaultError::wrong_password())
}
```

**Why this specific shape:** KDF parameters are stored alongside the ciphertext as a structural unit — not in a server-negotiated handshake, not in a config file, not in a "supported algorithms" list. The client reads the params FROM the wrapped key and uses exactly those. Downgrade attack → client uses wrong params → derived key is wrong → AES-GCM decrypt fails → `wrong_password()` error. The attack is structurally impossible because the wrong KDF produces the wrong key, which fails decryption. SP5 (zero fallback) means there's no "try a weaker KDF" path. Applicable to any password-derived encryption system.

**Source:** Vault plan, Section 4.3, L078 gap #2 (ETH Zurich 2026 downgrade research)

---

### Pattern 47: Sleep-Wake Timer Detection (tickDelta Heartbeat)

**What it solves:** Laptop lid closes or phone locks → OS suspends JS timers → on wake, `Date.now() - lastSeen` is hours → heartbeat logic kills the socket → every device that was sleeping reconnects simultaneously → thundering herd reconnect storm overwhelms the server.

**L055 chain:** Server overwhelmed by reconnects → all sleeping clients reconnected at once → heartbeat killed their sockets on wake → **deepest root: heartbeat cannot distinguish "OS suspended my timer" from "server is dead." It treats timer suspension and network failure identically — but they have fundamentally different physics.**

```typescript
// SDK Protocol — WebSocket heartbeat with sleep-wake detection
const KEEPALIVE_INTERVAL = effectiveHeartbeat(config); // default 15_000ms
const KEEPALIVE_TIMEOUT = config.heartbeatTimeoutMs ?? 30_000;
let lastTick = Date.now();
let lastSeen = Date.now(); // updated on every server message

const heartbeat = setInterval(() => {
  const now = Date.now();
  const tickDelta = now - lastTick;
  lastTick = now;

  // SLEEP-WAKE DETECTION: JS setInterval pauses during OS sleep.
  // On wake, the interval fires with tickDelta = hours instead of ~15s.
  // If tickDelta > 2× expected, the OS just woke up.
  if (tickDelta > KEEPALIVE_INTERVAL * 2) {
    // OS just woke up — DON'T kill the socket. Probe first.
    // The TCP connection may still be alive (OS kept it open).
    lastSeen = now; // Reset timer — give server a chance to respond
    socket.send(JSON.stringify({ kind: 'ping', request_id: crypto.randomUUID() }));
  } else if (now - lastSeen > KEEPALIVE_TIMEOUT) {
    // Normal timeout — server hasn't responded in 30s. Kill and reconnect.
    socket.close(); // Force onclose → triggers reconnect with backoff
  } else {
    // Normal heartbeat — keep alive
    socket.send(JSON.stringify({ kind: 'ping', request_id: crypto.randomUUID() }));
  }
}, KEEPALIVE_INTERVAL);
```

**Why this specific shape:** The `tickDelta` measurement is the key insight. In normal operation, `setInterval(fn, 15000)` fires every ~15s, so `tickDelta ≈ 15000`. After OS sleep/wake, the first fire has `tickDelta = hours`. This is a reliable, zero-cost signal that requires no OS APIs, no visibility change listeners, no platform-specific code. It works identically on browser, Electron, React Native, and Node.js. The probe-instead-of-kill behavior prevents the thundering herd — devices wake up, verify the connection is alive, and continue without disconnecting. Applicable to any long-lived WebSocket/SSE connection on devices that sleep.

**Source:** SDK Protocol plan, Section 8, GAP R13-2

---

### Pattern 48: Client-Side Payload Pre-Validation (Poison Pill Guard)

**What it solves:** Client sends a 500MB mutation payload → WebSocket transmits it → server receives it → server rejects it (too large) → 500MB of bandwidth wasted, server parser may OOM, and the client gets an error 30 seconds later instead of immediately.

**L055 chain:** Wasted bandwidth + server OOM risk → payload rejected at server → **deepest root: validation happens at the wrong boundary. The client KNOWS the size limit and has the payload in memory — it can reject in microseconds without touching the network.**

```typescript
// Physics bounds — SDK enforces regardless of consumer config
const MIN_HEARTBEAT_MS = 1_000;              // < 1s = network spam
const MAX_PAYLOAD_CEILING = 64 * 1024 * 1024; // 64MB = OOM on mobile

export function effectiveMaxPayload(config: ConnectConfig): number {
  // Three-way minimum: consumer preference, platform limit, absolute ceiling
  const consumer = config.maxPayloadBytes ?? 16 * 1024 * 1024; // 16MB default
  const platform = config._platformMaxPayloadBytes ?? Infinity; // e.g., iOS WKWebView limit
  return Math.min(consumer, platform, MAX_PAYLOAD_CEILING);
}

// In the SDK's send() path — BEFORE touching the WebSocket:
async function send(payload: TransportPayload): Promise<void> {
  const serialized = canonicalSerialize(payload);
  const maxBytes = effectiveMaxPayload(this.config);
  if (serialized.byteLength > maxBytes) {
    throw new TransportError({
      code: 'PAYLOAD_TOO_LARGE',
      message: `Payload ${serialized.byteLength} bytes exceeds limit ${maxBytes}`,
      retryable: false,
      remediation: `Split mutation into smaller batches under ${maxBytes} bytes`,
    });
  }
  this.socket.send(serialized);
}
```

**Why this specific shape:** The three-way minimum (`consumer`, `platform`, `ceiling`) handles three independent constraints: (1) the consumer may want a lower limit for their use case, (2) the platform may impose a physical limit (WKWebView, React Native bridge), (3) the absolute ceiling prevents OOM on any device. The `_platformMaxPayload` prefix with underscore signals "set by the SDK internals, not by consumer code." RPN 540 (P0) in the risk registry — this is a denial-of-service vector if omitted. The pattern applies to any client-server protocol where the client can pre-validate constraints before incurring network cost.

**Source:** SDK Protocol plan, Section 7, R88 (RPN=540, P0)

---

### Pattern 49: Topology Cohort Serialization — O(topologies) not O(clients)

**What it solves:** 10,000 WebSocket clients subscribed → each client handler independently serializes the WriteSet to CBOR → 10,000× CPU cost for the same serialization → server CPU saturates at a few hundred concurrent clients.

**L055 chain:** Server CPU saturates → serialization is the bottleneck → each handler serializes independently → **deepest root: identical work is duplicated per-client instead of per-unique-output. Most clients receive the SAME bytes because they share the same subscription topology.**

```rust
// After WriteSet is built and committed:
let writeset = WriteSet::new(tx_id, committed_at, source_event_id, changes);

// The Subscription Evaluator groups clients by unique topology:
// 1. Group clients by unique topology hash
let cohorts: HashMap<TopologyHash, (FilteredWriteSet, Vec<ClientHandle>)> =
    group_by_topology(&writeset, &subscription_index);

// 2. Serialize ONCE per cohort (not per client)
for (hash, (filtered_ws, clients)) in &cohorts {
    let cbor_bytes: bytes::Bytes = ciborium_to_bytes(filtered_ws);
    let shared = Arc::new(cbor_bytes);
    // 3. All clients in this cohort share the same Arc<Bytes>
    for client in clients {
        client.send(Message::Binary(shared.clone())).await;
    }
}
```

**Why this specific shape:** In practice, most deployments have 2-5 unique subscription topologies (workspace-wide, owner-filtered, mentioned-filtered, none). 10,000 clients with 3 topologies = 3 CBOR serializations + 10,000 Arc clones. Arc clone is a single atomic increment — essentially free. The data isolation guarantee is structural: clients with `include_old_values: false` physically receive different CBOR bytes than clients with `include_old_values: true` — no filtering bypass is possible because the CBOR was built from a different `FilteredWriteSet` struct. Cost scales with topology diversity (bounded, small), not client count (unbounded, large). Applicable to any pub/sub system where subscribers cluster into a small number of distinct filter configurations.

**Source:** Reactive Daemon plan, Section 8.3, Round 1 gap fix

---

### Pattern 50: Cohort Snapshot for WAL Checkpoint Prevention

**What it solves:** Each hydrating client opens a SQLite read transaction for paginated entity streaming. Under continuous high traffic, overlapping per-client read transactions prevent the WAL from EVER checkpointing — even though no individual reader violates a timeout, there is ALWAYS an active reader older than the latest write. WAL grows to hundreds of gigabytes and exhausts disk.

**L055 chain:** Disk exhaustion → WAL never checkpoints → overlapping read transactions hold old snapshots → **deepest root: each client opens its own read transaction, and the aggregate effect of many short-lived transactions is equivalent to one infinite-lived transaction.**

```rust
// WRONG: Per-client read transaction — WAL never checkpoints under load
async fn hydrate_client(db: &Database, ws: &mut WebSocket) {
    let read_tx = db.begin_read().await; // Each client holds its own snapshot
    // ... stream entities in chunks ...
    // If 100 clients hydrate in overlapping windows, WAL is pinned for the
    // entire duration of the slowest client. Under continuous load, always pinned.
}

// RIGHT: One global cohort snapshot refreshed every 1s
static HYDRATION_COHORT: RwLock<Arc<CohortSnapshot>> = ...;

// Background task refreshes every 1s:
async fn cohort_refresh_loop(db: &Database) {
    loop {
        let read_tx = db.begin_read().await;
        let tx_id = read_tx.latest_tx_id();
        let snapshot = Arc::new(CohortSnapshot { read_tx, tx_id_at_start: tx_id });
        *HYDRATION_COHORT.write().await = snapshot;
        // Old Arc dropped when last client using it finishes — WAL freed
        tokio::time::sleep(Duration::from_secs(1)).await;
    }
}

async fn hydrate_client(ws: &mut WebSocket) {
    let cohort = HYDRATION_COHORT.read().await;
    let read_tx = cohort.read_tx.clone(); // Arc — shared, NOT per-client
    let tx_id_at_start = cohort.tx_id_at_start;

    // Pool starvation guard — cap concurrent hydrations to pool_size/2
    let _permit = HYDRATION_SEMAPHORE.acquire().await.unwrap();

    // Stream entities using shared snapshot...
    let mut offset = 0;
    loop {
        let chunk = read_tx.query_entities(&workspace_id, CHUNK_SIZE, offset).await?;
        if chunk.is_empty() { break; }
        ws.send(full_chunk_frame(&chunk)).await?;
        offset += chunk.len();
    }
    ws.send(full_end_frame(tx_id_at_start)).await?;
    // After full_end: client switches to delta mode for WriteSets after tx_id_at_start
}
```

**Why this specific shape:** The WAL checkpoint problem is a classic emergent behavior — individually correct behavior (short-lived read transactions) produces globally pathological behavior (WAL never freed) under load. The cohort snapshot collapses N concurrent transactions into 1, refreshed every 1s. Maximum WAL accumulation = 1 second of writes, regardless of client count. The `HYDRATION_SEMAPHORE` (Pattern 3) prevents pool starvation from mass reconnects. The hydration buffer (separate Tokio task draining broadcast into `VecDeque` with 1024-batch capacity limit) handles concurrent mutations during streaming without tokio-tungstenite cancellation safety issues. Applicable to any system doing paginated reads from a WAL-mode database under concurrent write load.

**Source:** Reactive Daemon plan, Section 8.5, Red Team Round 12 — Agent 1

---

### Pattern 51: DB Writer Loop Immortality (MPSC Never Panics)

**What it solves:** The single-threaded MPSC DB writer is the absolute SSOT for atomicity, durability, and broadcast. If it panics or exits on any error, the ENTIRE system halts — no writes, no broadcasts, no subscriptions. One malformed transaction must not kill the database.

**L055 chain:** System permanently halts → DB writer thread exited → a transaction caused an error → error propagated via `?` → **deepest root: the `?` operator in a loop body treats every error as fatal. In an immortal service loop, individual transaction errors must be isolated and reported, not propagated.**

```rust
fn mpsc_writer_loop(
    mpsc_rx: Receiver<TxRequest>,
    commitlog: &mut CommitLog,
    writeset_tx: broadcast::Sender<Arc<Vec<(WriteSet, Bytes)>>>,
) {
    // This loop MUST NEVER exit. It is the heartbeat of the entire system.
    // A single bad transaction must not crash the database.
    loop {
        // 1. Block until at least one transaction arrives
        let first = match mpsc_rx.recv() {
            Ok(req) => req,
            Err(_) => {
                // All senders dropped — daemon is shutting down
                tracing::info!("[db_writer] channel closed, exiting gracefully");
                return;
            }
        };

        let mut pending_replies: Vec<oneshot::Sender<TransactResult>> = Vec::new();
        let mut pending_writesets: Vec<(WriteSet, Bytes)> = Vec::new();

        // Process first request — errors are per-request, NEVER propagated
        match process_one(&first, &mut pending_replies, &mut pending_writesets) {
            Ok(()) => {},
            Err(e) => {
                // Reply error to THIS request. Loop continues.
                tracing::error!("[db_writer] process error: {e}");
                if let Some(reply) = first.reply_tx {
                    let _ = reply.send(Err(e)); // Best-effort reply
                }
                continue; // DO NOT exit. Process next request.
            }
        }

        // 2. Drain all immediately available (batch accumulation)
        while pending_writesets.len() < 1000 {
            match mpsc_rx.try_recv() {
                Ok(msg) => {
                    if let Err(e) = process_one(&msg, &mut pending_replies, &mut pending_writesets) {
                        tracing::error!("[db_writer] batch item error: {e}");
                        if let Some(reply) = msg.reply_tx {
                            let _ = reply.send(Err(e));
                        }
                        // Skip this item, continue batch
                    }
                }
                Err(_) => break, // Queue momentarily empty — flush now
            }
        }

        // 3. Single fsync for the entire batch (Pattern 10: Group Commit)
        if let Err(e) = commitlog.append_batch(&pending_writesets) {
            // Fsync failure is catastrophic but we STILL don't panic.
            // Reply error to all pending requests. Loop continues to try next batch.
            tracing::error!("[db_writer] fsync FAILED: {e} — replying error to {n} requests",
                           n = pending_replies.len());
            for reply in pending_replies {
                let _ = reply.send(Err(TransactError::durability_failure()));
            }
            continue;
        }

        // 4. Broadcast to subscription evaluator (Pattern 41: Batch Broadcast)
        let shared = Arc::new(pending_writesets);
        let _ = writeset_tx.send(shared); // Ignore if no receivers

        // 5. Reply success to all pending requests
        for reply in pending_replies {
            let _ = reply.send(Ok(TransactResult::success()));
        }
    }
}
```

**Why this specific shape:** The `?` operator is lethal in a service loop — it converts every `Err` into a thread exit. The DB writer replaces ALL `?` with explicit `match` arms that log + reply error + continue. Even `fsync` failure (catastrophic) replies error to pending clients but keeps the loop alive for the next batch. The only exit condition is `mpsc_rx.recv() → Err` = all senders dropped = deliberate shutdown. This matches the immortal process model: the writer is like `init` (PID 1) — if it dies, everything dies. Therefore, it must not die. Applicable to any single-writer service loop (message queues, event sourcing, transaction logs).

**Source:** Reactive Daemon plan, Section 8.2, corroborated by Round 5 audit

---

### Pattern 52: HKDF-Derived Stable Operational Key

**What it solves:** The vault needs multiple operational keys (handle HMAC key, session MAC key, internal encryption contexts). If these are generated randomly at boot, every daemon restart invalidates all outstanding handles, sessions, and cached references — forcing full re-authentication and re-creation.

**L055 chain:** Handles/sessions invalidated on restart → operational keys changed → keys were random per boot → **deepest root: operational keys are generated independently of the long-lived key material. They should be DERIVED deterministically from the KEK so they're stable across restarts as long as the KEK is valid.**

```rust
use hkdf::Hkdf;
use sha2::Sha256;

/// Derive a stable operational key from the KEK using HKDF.
/// Same KEK + same device_id + same info string = same derived key.
/// Survives daemon restarts. Rotates automatically when KEK changes.
fn derive_operational_key(
    kek: &[u8; 32],
    device_id: &[u8],
    purpose: &str, // e.g., "handle-mac-key", "session-mac-key"
) -> [u8; 32] {
    let hkdf = Hkdf::<Sha256>::new(Some(device_id), kek);
    let mut okm = [0u8; 32];
    hkdf.expand(purpose.as_bytes(), &mut okm)
        .expect("32 bytes is a valid HKDF-SHA256 output length");
    okm
}

// At vault boot:
impl CredentialsVault {
    fn boot(kek: [u8; 32], device_id: DeviceId) -> Self {
        // Deterministic derivation — same result on every boot with same KEK
        let handle_hmac_key = derive_operational_key(
            &kek, &device_id.0, "handle-mac-key"
        );
        let session_mac_key = derive_operational_key(
            &kek, &device_id.0, "session-mac-key"
        );
        Self {
            kek,
            handle_hmac_key,
            session_mac_key,
            // ... other fields
        }
    }
}
```

**Why this specific shape:** HKDF (RFC 5869) is the standard key derivation function for extracting multiple keys from one master key. The `salt` = `device_id` ensures different devices derive different operational keys (a leaked handle key on Device A doesn't help on Device B). The `info` = purpose string ensures each operational use gets a distinct key (handle HMAC key cannot be used as session MAC key). The derivation is deterministic: restart the daemon 100 times → same operational keys → all outstanding handles remain valid. KEK rotation (password change via Pattern 43/44) automatically rotates all derived keys. Applicable to any system that needs multiple stable keys derived from a single long-lived secret: session management, API key derivation, per-tenant encryption contexts.

**Source:** Vault plan, Section 5h, Round 6 fix (Agent 1 — Gemini #1)

---

### Pattern 53: AUTOINCREMENT Cursor Schema (Vacuum-Proof Replay)

**What it solves:** Cursor-based pagination over SQLite tables breaks silently after `VACUUM`. Standard SQLite `INTEGER PRIMARY KEY` (bare rowid) is reused after DELETE and reassigned during VACUUM. A client holding cursor `last_seen_id = 500` reconnects after VACUUM → rowid 500 now points to a completely different row → silent data skip or replay.

**L055 chain:** Client replays wrong events → cursor pointed to wrong row → VACUUM reassigned rowids → **deepest root: bare rowid is not a stable identifier. Only `AUTOINCREMENT` guarantees strict monotonicity and non-reuse after deletion.**

```sql
-- WRONG: bare rowid — reused after DELETE, reassigned by VACUUM
CREATE TABLE business_event_ledger (
    id INTEGER PRIMARY KEY,  -- rowid alias, NOT stable
    ...
);

-- RIGHT: AUTOINCREMENT — monotonic, never reused, VACUUM-proof
CREATE TABLE business_event_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,  -- stable cursor
    ...
);
```

**Why this specific shape:** SQLite's `AUTOINCREMENT` uses an internal `sqlite_sequence` table to track the highest-ever rowid. After DELETE, the rowid is never reused. After VACUUM, rowids are not reassigned. This makes `id` a stable, monotonic cursor for any replay/pagination system. The cost is minimal (one extra table lookup per INSERT). Additionally, cursor values sent over the wire should be stringified (`"89000"` not `89000`) to prevent integer overflow on 32-bit clients consuming 64-bit rowids. Applicable to any event store, audit log, or changelog table used for cursor-based sync.

**Source:** SDK Protocol plan, R54 (RPN=540, P0); Reactive Daemon plan, Section 10

---

### Pattern 54: Post-Reduce Output Validation (NaN Guard After User Computation)

**What it solves:** Pattern 12 validates at ingress — NaN, Infinity, oversized payloads are caught before they enter the system. But user-defined reducers (FSM configs with float-valued context fields) can PRODUCE NaN/Infinity from valid inputs (e.g., division by zero in a guard expression). Valid input → reducer → invalid output → written to SQLite → every subsequent read of that row crashes client-side JSON parsing.

**L055 chain:** Client crash on entity load → NaN in SQLite → reducer produced NaN → **deepest root: validation only at ingress assumes all internal computation produces valid output. User-defined computation (reducers, formulas, scripts) is an untrusted boundary INSIDE the system.**

```rust
/// Recursive deep validation of reducer output before DB write.
/// Catches NaN/Infinity in any nested position of the JSON state.
fn validate_no_non_finite(value: &serde_json::Value) -> Result<(), ReducerError> {
    match value {
        serde_json::Value::Number(n) => {
            if let Some(f) = n.as_f64() {
                if f.is_nan() || f.is_infinite() {
                    return Err(ReducerError::non_finite_output(f));
                }
            }
            Ok(())
        }
        serde_json::Value::Array(arr) => {
            for item in arr { validate_no_non_finite(item)?; }
            Ok(())
        }
        serde_json::Value::Object(map) => {
            for (_, v) in map { validate_no_non_finite(v)?; }
            Ok(())
        }
        _ => Ok(()),
    }
}

// In the DB Writer, AFTER reduce() but BEFORE SQLite write:
let new_state = reducer.reduce(current_state, action)?;
validate_no_non_finite(&new_state)?;  // Catch NaN/Infinity BEFORE persistence
db.upsert_attribute_fact(entity_id, "prop:fsm:context", &new_state)?;
```

**Why this specific shape:** Two validation boundaries, not one. Pattern 12 guards the ingress (external input). This pattern guards the egress of user-defined computation (internal output). The recursive walker handles arbitrarily nested JSON state — a top-level check would miss `{"context": {"score": NaN}}`. Applicable to any system that executes user-defined or data-driven computation and persists the result: workflow engines, rule evaluators, formula calculators, scripting sandboxes.

**Source:** Server-Side Kernel plan, Section 9, Agent 2 deliverable 8a, R17 mitigation

---

### Pattern 55: Unicode Normalization at KDF Boundary (NFKD)

**What it solves:** User sets password on Mac (which normalizes text to NFD). User unlocks on Windows (which uses NFC). The byte representation of `"café"` differs between NFC (5 bytes) and NFD (6 bytes — `e` + combining accent). Different bytes → different Argon2id output → different MK → cannot decrypt KEK → "wrong password" error on a correct password.

**L055 chain:** Correct password rejected → MK derivation produced different key → password bytes differed → **deepest root: Unicode has multiple byte representations of the same visual string. KDF operates on bytes, not visual characters. Without normalization, the same password produces different keys on different platforms.**

```rust
use unicode_normalization::UnicodeNormalization;

fn derive_master_key(password: &str, salt: &[u8; 16]) -> [u8; 32] {
    // CRITICAL: Normalize to NFKD BEFORE KDF.
    // NFC "café" (5 bytes) and NFD "café" (6 bytes) must produce identical keys.
    // NFKD is the most aggressive normalization — decomposes AND replaces compatibility chars.
    // 1Password uses NFKD. This is the industry-proven choice.
    let normalized: String = password.nfkd().collect();

    argon2id_derive(
        normalized.as_bytes(),
        salt,
        64,  // memory_mib
        3,   // iterations
        4,   // parallelism
    )
}

// Conformance test — MUST pass on every platform:
#[test]
fn nfc_and_nfd_produce_same_key() {
    let nfc = "caf\u{00E9}";        // é as single codepoint
    let nfd = "cafe\u{0301}";       // e + combining acute accent
    let salt = [0u8; 16];
    assert_eq!(
        derive_master_key(nfc, &salt),
        derive_master_key(nfd, &salt),
        "NFC and NFD inputs MUST produce identical MK"
    );
}
```

**Why this specific shape:** NFKD (Normalization Form Compatibility Decomposition) is the most aggressive Unicode normalization — it decomposes composed characters AND replaces compatibility characters with their canonical equivalents. This maximizes cross-platform consistency. The conformance test with NFC vs NFD inputs is the verification. This applies to ANY system where user-provided text is hashed, signed, or used as key derivation input across platforms: password storage, HMAC signing, any cross-platform authentication.

**Source:** Vault plan, Section 4.1 (1Password NFKD pattern), Section 5m conformance tests

---

### Pattern 56: Global Process Umask (Data-at-Rest by Construction)

**What it solves:** A daemon creates SQLite databases, WAL files, SHM files, lockfiles, temp files, log files. Each `open()` / `create()` call must specify correct permissions. One missed call → sensitive data readable by other users on the system. Permission-per-file is discipline-based (Society). Umask is OS-enforced (Physics).

**L055 chain:** Sensitive file readable by other users → file created with wrong permissions → `open()` call didn't specify 0600 → **deepest root: relying on every individual file creation to specify permissions is discipline-based. A single umask call makes the OS kernel enforce it for ALL file creations, including those inside libraries you don't control.**

```rust
fn main() {
    // ABSOLUTE FIRST INSTRUCTION — before Tokio, before config, before ANY file I/O.
    // Makes every file the process creates born with 0600 (owner read/write only).
    // This includes files created by SQLite (WAL, SHM), by tempfile crate,
    // by tracing/log crate, by ANY dependency. The OS kernel enforces it.
    #[cfg(unix)]
    unsafe { libc::umask(0o077); }  // complement: 0o777 - 0o077 = 0o700 dirs, 0o600 files

    // NEVER restore the old umask. This is permanent for the process lifetime.
    // Restoring would create a window where files could be created with wrong permissions.

    // Now safe to initialize runtime, open files, etc.
    let rt = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .unwrap();
    rt.block_on(daemon_main());
}
```

**Why this specific shape:** The umask is set BEFORE Tokio runtime initialization because `runtime::Builder::new()` may create internal files (epoll fd, signal pipe). It's set before config parsing because the config file path might be logged to a file. The `0o077` mask ensures directories are 0700 and files are 0600 — owner-only access. This is a single line that provides data-at-rest protection for every file the process ever creates, including files created by dependencies. Applicable to any daemon or server process that handles sensitive data.

**Source:** SDK Protocol plan, Section 13, Task 0358 Deliverable #12 (GAP R25-3)

---

### Pattern 57: SQLite Production Boot Sequence (EXCLUSIVE + NORMAL)

**What it solves:** Two independent production failures: (1) A system `sqlite3` CLI with a different SQLite version reads the daemon's `-shm` shared memory file → ABI mismatch → silent data corruption. (2) An AI agent executing 10-50 mutations/second triggers `fsync` on every commit → SSD write amplification factor 3-10x → premature drive wear and degraded write throughput.

**L055 chain (ABI):** Silent data corruption → SHM ABI mismatch → two SQLite versions accessing same database → **deepest root: WAL shared memory is a binary format that changes between SQLite versions. Exclusive locking prevents any other process from accessing the SHM file.**

**L055 chain (SSD):** Premature SSD wear → excessive fsyncs → FULL synchronous mode → **deepest root: WAL mode makes NORMAL synchronous safe (crash recovery guaranteed via WAL replay). FULL mode adds an unnecessary fsync that the WAL already protects against.**

```rust
/// Called once at daemon boot, before any application queries.
fn configure_sqlite_production(conn: &rusqlite::Connection) -> Result<()> {
    // 1. EXCLUSIVE locking — prevents ABI corruption from external sqlite3 CLI
    // Also eliminates SHM file entirely (no shared memory needed when exclusive).
    conn.execute_batch("PRAGMA locking_mode = EXCLUSIVE;")?;

    // 2. WAL mode — enables concurrent readers during writes
    conn.execute_batch("PRAGMA journal_mode = WAL;")?;

    // 3. NORMAL synchronous — safe in WAL mode, eliminates redundant fsync.
    // WAL guarantees crash recovery via replay. FULL adds an extra fsync per
    // commit that WAL already protects against. At 50 mutations/sec:
    //   FULL:   50 fsyncs/sec × 4KB min write × WAF 3-10x = 600KB-2MB/sec SSD wear
    //   NORMAL: 0 extra fsyncs, WAL replay on crash = same durability, zero extra wear
    conn.execute_batch("PRAGMA synchronous = NORMAL;")?;

    // 4. Verify (defense in depth)
    let mode: String = conn.query_row("PRAGMA journal_mode;", [], |r| r.get(0))?;
    assert_eq!(mode, "wal", "WAL mode must be active");

    Ok(())
}
```

**Why this specific shape:** The three PRAGMAs must be set in this order: EXCLUSIVE first (takes the lock), WAL second (requires the lock for mode switch), NORMAL third (only safe after WAL is confirmed). This is a one-time boot sequence, not per-connection. The ABI corruption problem is non-obvious — it only manifests when a developer runs `sqlite3 mydb.db` while the daemon is running, which is common during development. Applicable to any SQLite-backed daemon or server, especially those co-located with developer tools.

**Source:** SDK Protocol plan, Section 13, Task 0358 Deliverables #14 (GAP R31-G3, R32-G3)

---

### Pattern 58: rAF Inbox Queue (Decouple Network from Render)

**What it solves:** At 10,000 mutations/sec from a backend, calling `applyDelta()` + `notifyAllSubscribers()` synchronously on every WebSocket message pegs the JS main thread to 100%. Scrolling, clicks, and animations freeze. The backend is fast; the browser cannot keep up at message granularity.

**L055 chain:** UI frozen → main thread saturated → every WebSocket message triggers React commit → **deepest root: network message arrival rate is coupled to render rate. They must be decoupled — network pushes at server speed, render pulls at display refresh rate (60Hz).**

```typescript
class WebSocketManager {
  private inboxQueue: WriteSetDelta[] = [];
  private isDraining: boolean = false;

  // Called on every WebSocket message — pushes to queue, does NOT render
  private onDelta(frame: WriteSetDelta): void {
    if (this.stagingCache) {
      // During hydration: buffer separately (Pattern 59)
      this.deltaQueue.push(frame);
    } else {
      this.inboxQueue.push(frame);
      if (!this.isDraining) {
        this.isDraining = true;
        requestAnimationFrame(this.drainInbox);
      }
    }
  }

  // Executes exactly ONCE per monitor refresh (~16ms / 60Hz).
  // Drains entire inbox accumulated since last frame in one batch.
  private drainInbox = (): void => {
    const batch = this.inboxQueue.splice(0);  // atomic snapshot + clear
    for (const delta of batch) {
      this.applyDelta(delta, /* skipNotify */ true);
    }
    this.rebuildDirtyTypeCaches();
    this.notifyAllSubscribers();  // ONE React commit per 16ms frame
    this.isDraining = false;
    // If more items arrived during drain, schedule another frame
    if (this.inboxQueue.length > 0) {
      this.isDraining = true;
      requestAnimationFrame(this.drainInbox);
    }
  };
}
```

**Why this specific shape:** `requestAnimationFrame` is the browser's built-in "execute once before next paint" primitive — it fires at exactly the display refresh rate (60Hz = 16ms, 120Hz = 8ms). By pushing deltas into `inboxQueue` at network speed and draining the entire queue once per rAF, the system achieves "infinite backend TPS → flawless 60 FPS frontend." The `skipNotify: true` flag applies all deltas in the batch before any React notification, preventing intermediate partial renders. Applicable to any browser application receiving high-frequency real-time updates: chat, dashboards, trading UIs, collaborative editors.

**Source:** Reactive Daemon plan, Section 11, Red Team Round 21 — Agent 1

---

### Pattern 59: Hydration Tearing Prevention (Staging Cache + Causality Flush)

**What it solves:** Client connects → server streams full state in chunks (Pattern 31) → concurrent mutations produce deltas during streaming → without buffering, deltas are applied to `entityCache` → `full_end` swaps staging cache into `entityCache` → overwrites the deltas → silent data loss. Alternatively, rendering during chunked hydration shows incomplete state (half the entities loaded).

**L055 chain:** Missing entities after hydration → deltas overwritten by staging swap → **deepest root: two concurrent write streams (chunks + deltas) target the same cache without coordination. Need a state machine that sequences them.**

```typescript
class WebSocketManager {
  // Three-part hydration state machine:
  private stagingCache: Map<string, Entity> | null = null;  // accumulates chunks
  private deltaQueue: WriteSetDelta[] = [];                  // buffers concurrent deltas
  private typeIndex: Map<string, Set<string>> = new Map();   // O(1) type lookups

  private onFullStart(estimatedCount: number): void {
    this.stagingCache = new Map();
    this.deltaQueue = [];
    // NO React renders during hydration — stagingCache is invisible to subscribers
  }

  private onFullChunk(entities: Entity[]): void {
    for (const entity of entities) {
      this.stagingCache!.set(entity.id, entity);
    }
    // Still no render — accumulating silently
  }

  private onFullEnd(txIdAtSnapshot: number): void {
    // 1. Atomic swap — staging becomes live
    this.entityCache = this.stagingCache!;
    this.stagingCache = null;

    // 2. Replay buffered deltas with skipNotify — apply ALL before any render
    for (const delta of this.deltaQueue) {
      this.applyDelta(delta, /* skipNotify */ true);
    }
    this.deltaQueue = [];

    // 3. Rebuild type caches from complete state
    this.rebuildAllTypeCaches();

    // 4. ONE notification — atomic UI transition from empty → fully hydrated
    this.notifyAllSubscribers();

    // 5. Set cursor for future delta mode
    this.lastTxId = txIdAtSnapshot;
  }
}
```

**Why this specific shape:** The staging cache is the key insight — it's invisible to React subscribers, so no partial renders occur during chunked streaming. The delta queue captures concurrent mutations that arrive during streaming, preventing the swap from destroying them. The `skipNotify: true` on delta replay ensures all buffered deltas are applied before any React commit — preventing "hydration tearing" where components briefly render stale state mid-apply. The single `notifyAllSubscribers()` at the end produces one atomic UI transition. Client-side mirror of Pattern 31 (server-side reconnect handoff). Applicable to any client that receives paginated full-state followed by live deltas.

**Source:** Reactive Daemon plan, Section 11, Red Team Rounds 2-3 — Agent 3

---

### Pattern 60: Cancellation-Unsafe Sink Guard (Dedicated Drain Task)

**What it solves:** During chunked hydration, the server must simultaneously (a) send chunks over WebSocket and (b) buffer incoming broadcast WriteSets. The natural approach is `tokio::select!` on `ws.send(chunk)` and `broadcast_rx.recv()`. But `tokio-tungstenite`'s `SinkExt::send()` is NOT cancellation-safe — if `select!` drops the send future mid-write, the TCP connection's internal framing state is permanently corrupted. All subsequent messages are garbled.

**L055 chain:** Garbled WebSocket messages → TCP framing corrupted → `select!` dropped send future mid-write → **deepest root: `SinkExt::send()` maintains internal state between polls. Dropping it mid-poll leaves that state inconsistent. This is a property of the tokio-tungstenite implementation, not of the WebSocket protocol.**

```rust
async fn hydrate_client(
    ws: &mut WebSocket,
    broadcast_rx: &mut broadcast::Receiver<Arc<Vec<(WriteSet, Bytes)>>>,
) {
    const MAX_HYDRATION_BUFFER: usize = 1024;
    let hydration_buffer: Arc<Mutex<VecDeque<Arc<Vec<(WriteSet, Bytes)>>>>> =
        Arc::new(Mutex::new(VecDeque::new()));
    let buffer_overflow = Arc::new(AtomicBool::new(false));

    // DEDICATED DRAIN TASK — physically decoupled from TCP sender.
    // This task reads broadcast_rx independently. The main loop sends
    // chunks sequentially — NO tokio::select! on ws.send().
    let buf_clone = hydration_buffer.clone();
    let overflow_clone = buffer_overflow.clone();
    let drain_task = tokio::spawn(async move {
        while let Ok(batch) = broadcast_rx.recv().await {
            let mut buf = buf_clone.lock().await;
            if buf.len() >= MAX_HYDRATION_BUFFER {
                overflow_clone.store(true, Ordering::Release);
                tracing::warn!("[hydration] buffer overflow — client too slow");
                break;
            }
            buf.push_back(batch);
        }
    });

    // Main loop: send chunks sequentially. Safe — no select! on send.
    loop {
        if buffer_overflow.load(Ordering::Acquire) {
            ws.close(CloseFrame { code: 1008, reason: "too slow".into() }).await.ok();
            break;
        }
        let chunk = db.next_chunk().await;
        if chunk.is_empty() { break; }
        ws.send(Message::Binary(encode_chunk(&chunk))).await?;  // NOT in select!
    }

    drain_task.abort();
    // After hydration: drain buffer into normal delta processing
}
```

**Why this specific shape:** The dedicated Tokio task completely decouples broadcast consumption from WebSocket sending. The main loop calls `ws.send()` sequentially — never inside `select!` — preserving TCP framing integrity. The buffer with 1024-batch capacity provides backpressure: if the client's network can't keep up with the server's write velocity, hydration is aborted with 1008 rather than letting the buffer grow unboundedly. This pattern applies to any Tokio server that mixes WebSocket sending with concurrent async operations. The rule: **never `tokio::select!` on `SinkExt::send()`**.

**Source:** Reactive Daemon plan, Section 8.5, Red Team Round 9 — Agent 1

---

### Pattern 61: Auth Token as Thunk (Reconnect Credential Freshness)

**What it solves:** WebSocket connects with a JWT. JWT expires after 1 hour. Connection drops after 3 hours. Reconnect loop uses the original (expired) token. Server rejects with 4001 Unauthorized. Client retries with backoff (Pattern 8). Every retry uses the same expired token. Infinite 4001 loop until the user hard-refreshes the browser.

**L055 chain:** Infinite reconnect failure → every retry uses expired token → token was captured at connect time → **deepest root: the token is a static value captured once. It should be a lazy function that fetches a fresh token at each reconnect attempt.**

```typescript
interface WebSocketManagerConfig {
  // WRONG: static token captured at construction time
  // token: string;

  // RIGHT: thunk that fetches fresh token at connection time
  tokenProvider: () => Promise<string>;

  url: string;
  // ... other config
}

class WebSocketManager {
  private tokenProvider: () => Promise<string>;

  constructor(config: WebSocketManagerConfig) {
    this.tokenProvider = config.tokenProvider;
  }

  async connect(): Promise<void> {
    if (this.reconnectAttempt > 0) {
      const backoffMs = Math.min(1000 * 2 ** this.reconnectAttempt, 30000);
      const jitterMs = Math.random() * 5000;
      await sleep(backoffMs + jitterMs);  // Pattern 8
    }

    // FRESH token on every connection attempt — not the stale original
    const token = await this.tokenProvider();

    const url = this.lastTxId != null
      ? `${this.url}?token=${token}&last_tx_id=${this.lastTxId}`
      : `${this.url}?token=${token}`;

    this.socket = new WebSocket(url);
    // ... setup handlers
  }
}

// Usage — tokenProvider reads from auth state, which refreshes independently
const manager = new WebSocketManager({
  tokenProvider: () => authStore.getValidToken(),  // may refresh via refresh_token
  url: 'ws://localhost:8787/ws',
});
```

**Why this specific shape:** The thunk (`() => Promise<string>`) is evaluated at connection time, not construction time. If the auth system has a refresh token mechanism, `getValidToken()` can transparently refresh the JWT before returning it. The WebSocket manager doesn't know or care about the refresh mechanism — it just calls the thunk. This prevents the 4001 death spiral and makes the reconnect loop self-healing. Applicable to any long-lived connection (WebSocket, SSE, gRPC stream) that uses time-bounded credentials (JWT, OAuth, signed URLs).

**Source:** Reactive Daemon plan, Section 11, Red Team Round 5 — Agent 3

---

### Pattern 62: Circuit Breaker 3-State FSM

**What it solves:** A service calls an external API (payment processor, LLM, webhook endpoint). The external service goes down. Without a circuit breaker, every request waits for the timeout (30s), accumulating blocked threads/tasks until the caller's own system collapses. The external failure cascades into an internal failure.

**L055 chain:** Caller system collapses → all threads blocked on timeouts → every request still tries the dead service → **deepest root: the system has no mechanism to STOP calling a service it already knows is down. Each request independently discovers the failure instead of sharing that knowledge.**

```rust
#[derive(Debug, Clone)]
enum CircuitState {
    Closed {
        /// Sliding window of recent call outcomes (time-based, not count-based)
        window: SlidingWindow,
    },
    Open {
        /// When to transition to HalfOpen and probe
        open_until: Instant,
    },
    HalfOpen {
        /// Number of probe requests allowed
        remaining_probes: u32,
        /// Probe results so far
        successes: u32,
        failures: u32,
    },
}

struct CircuitBreaker {
    state: CircuitState,
    config: CircuitBreakerConfig,
}

struct CircuitBreakerConfig {
    failure_rate_threshold: f64,      // e.g., 0.5 (50%)
    minimum_volume: u32,              // CRITICAL: minimum calls before rate is meaningful
    window_duration: Duration,        // e.g., 60 seconds
    open_duration: Duration,          // e.g., 30 seconds
    half_open_probes: u32,            // e.g., 3
    half_open_success_threshold: u32, // e.g., 2 (2 of 3 probes must succeed)
}

impl CircuitBreaker {
    fn should_allow(&mut self) -> Decision {
        match &self.state {
            CircuitState::Closed { window } => {
                // MINIMUM VOLUME GUARD: 2 failures / 2 calls = 100% failure rate
                // but that's a false signal. Require N calls before evaluating rate.
                if window.total_calls() < self.config.minimum_volume {
                    return Decision::Allow;
                }
                if window.failure_rate() >= self.config.failure_rate_threshold {
                    self.state = CircuitState::Open {
                        open_until: Instant::now() + self.config.open_duration,
                    };
                    Decision::Reject("circuit_open")
                } else {
                    Decision::Allow
                }
            }
            CircuitState::Open { open_until } => {
                if Instant::now() >= *open_until {
                    self.state = CircuitState::HalfOpen {
                        remaining_probes: self.config.half_open_probes,
                        successes: 0,
                        failures: 0,
                    };
                    Decision::Allow // First probe
                } else {
                    Decision::Reject("circuit_open")
                }
            }
            CircuitState::HalfOpen { remaining_probes, .. } => {
                if *remaining_probes > 0 {
                    Decision::Allow
                } else {
                    Decision::Reject("probing_complete")
                }
            }
        }
    }

    fn record_result(&mut self, outcome: CallOutcome) {
        // PERMANENT ERROR BYPASS: 401, 403, 404 are NOT circuit-breaker inputs.
        // They indicate caller misconfiguration, not service failure.
        // Recording them would open the circuit on config bugs, hiding the real issue.
        if outcome.error_class() == ErrorClass::Permanent {
            return; // Do not feed the failure window
        }

        match &mut self.state {
            CircuitState::Closed { window } => {
                window.record(outcome);
            }
            CircuitState::HalfOpen { successes, failures, remaining_probes, .. } => {
                *remaining_probes = remaining_probes.saturating_sub(1);
                match outcome {
                    CallOutcome::Success => *successes += 1,
                    CallOutcome::Failure(_) => *failures += 1,
                }
                if *remaining_probes == 0 {
                    if *successes >= self.config.half_open_success_threshold {
                        self.state = CircuitState::Closed {
                            window: SlidingWindow::new(self.config.window_duration),
                        };
                    } else {
                        self.state = CircuitState::Open {
                            open_until: Instant::now() + self.config.open_duration,
                        };
                    }
                }
            }
            CircuitState::Open { .. } => {} // Shouldn't happen — calls are rejected
        }
    }
}
```

**Why this specific shape:** Three critical sub-patterns embedded: (1) **Minimum volume threshold** — without it, 2/2 failures = 100% = false open. The circuit must observe enough calls for the failure rate to be statistically meaningful. (2) **Permanent error bypass** — 4xx errors (auth failure, not found, validation error) indicate caller bugs, not service failure. Recording them poisons the failure window and opens the circuit on misconfiguration. Only transient errors (timeout, 5xx, connection refused) feed the sliding window. (3) **Per-host granularity** — circuit breakers should be keyed by host, not by URL. A single failing endpoint on an otherwise healthy host should not circuit-break all endpoints on that host, but a DNS-level outage should. Applicable to any system calling external services: payment processors, LLM APIs, webhooks, third-party data feeds.

**Source:** SDK Infrastructure Resilience plan, Section 7 (L078 research), Section 12 (Requirements R6/R8/R9/R11)

---

### Pattern 63: Append-Only Journal as SSOT (With Derived Projection)

**What it solves:** A stateful system maintains both a log of events AND a mutable accumulator struct. The log says one thing; the accumulator says another. Which is truth? The accumulator, being mutable, can diverge silently — a missed update, a partial write, a crash between updating the log and the accumulator. Every "mutable state + log" system has this latent divergence bug.

**L055 chain:** State divergence → accumulator disagrees with log → both are writable → **deepest root: two sources of truth exist. The log is append-only (safe). The accumulator is mutable (unsafe). The accumulator must be DERIVED from the log, not maintained independently.**

```rust
/// The journal is the ONLY writable state. Everything else is derived.
enum JournalEntry {
    StepStarted {
        seq: u64,
        step_id: StepId,
        attempt: u32,
        input: StepInput,             // strictly typed — serde_json::Value BANNED
        prev_hash: Hash,              // SHA-256 of previous entry (chain integrity)
        hlc: HybridLogicalClock,      // causal ordering (Pattern 67)
        lease_binding: LeaseBinding,   // SP7: who executed this
    },
    StepCompleted {
        seq: u64,
        step_id: StepId,
        output: StepOutput,           // typed OR ExternalRef for large payloads (Pattern 68)
        duration_ns: u64,
    },
    StepFailed {
        seq: u64,
        step_id: StepId,
        error: StepError,
        retry_eligible: bool,
    },
    Suspended {
        seq: u64,
        step_id: StepId,
        wait_condition: String,
        suspend_payload: SuspendPayload,
    },
    Resumed {
        seq: u64,
        step_id: StepId,
        resolution: SignalResolution,
    },
    PendingCommit {
        seq: u64,
        step_id: StepId,
        intent: PrimitiveIntent,       // Pattern 66: what to execute on sync
        expected_result: StepOutput,
        speculative_depth: u32,        // Pattern 65: taint tracking
    },
    CommitConfirmed { seq: u64, step_id: StepId, authority_seq: u64 },
    CommitRejected { seq: u64, step_id: StepId, reason: RejectionReason, rollback_to: u64 },
    Snapshot { /* Pattern 64 */ seq: u64, cursor: ResumptionCursor, materialized_state: ExecutionState, prev_hash: Hash, authority_signature: Option<Signature> },
}

/// The projection is read-only, derived from the journal.
/// It is a CACHE, not truth. Can be rebuilt from the journal at any time.
struct ExecutionProjection {
    cursor: u64,                       // last processed journal seq
    current_step: Option<StepId>,
    completed_steps: HashMap<StepId, StepOutput>,  // memoization index
    state: ExecutionState,
}

impl ExecutionProjection {
    /// Rebuild projection from journal — the ONLY way to construct it
    fn from_journal(entries: &[JournalEntry]) -> Self {
        let mut proj = Self::empty();
        for entry in entries {
            proj.apply(entry);  // pure fold — no IO, no side effects
        }
        proj
    }
}
```

**Why this specific shape:** The journal is append-only — it cannot diverge from itself. The projection is derived by folding over the journal — it cannot diverge from the journal. There is ONE source of truth (journal) and ONE derived view (projection). The projection can be discarded and rebuilt at any time. On crash recovery, the system replays the journal to reconstruct the projection — no "was the accumulator updated before the crash?" ambiguity. The `prev_hash` chain provides tamper detection. Applicable to any stateful system: workflow engines, game state, shopping carts, audit trails, collaborative editors.

**Source:** Workflow Engine Durability plan, Section 1a (L055 chain), Section 8a

---

### Pattern 64: Epoch Genesis Block (Log Compaction With Hash Chain Continuity)

**What it solves:** An append-only journal (Pattern 63) grows indefinitely. You want to compact old entries. But each entry's `prev_hash` chains to the previous entry — deleting old entries breaks the hash chain, making subsequent verification impossible. How do you compact without destroying integrity?

**L055 chain:** Cannot compact journal → deleting entries breaks hash chain → **deepest root: the chain assumes every entry exists. Need a "new beginning" entry that is self-validating — a snapshot that serves as a new chain root.**

```rust
// The Snapshot variant in JournalEntry serves as an Epoch Genesis Block:
JournalEntry::Snapshot {
    seq: u64,                           // continues the monotonic sequence
    cursor: ResumptionCursor,           // where to resume execution
    materialized_state: ExecutionState, // full state at this point
    prev_hash: Hash,                    // SELF-REFERENTIAL: hash of this snapshot's own content
                                        // (excluding prev_hash field itself)
    authority_signature: Option<Signature>,  // Authority vouches for materialized state
}

// Compaction process:
fn compact_journal(journal: &mut Journal, authority: &Authority) -> Result<()> {
    // 1. Materialize current state by folding all entries
    let projection = ExecutionProjection::from_journal(journal.entries());

    // 2. Create Epoch Genesis Block
    let snapshot_content = SnapshotContent {
        seq: journal.next_seq(),
        cursor: projection.cursor(),
        materialized_state: projection.state().clone(),
    };
    let content_hash = sha256(&canonical_cbor(&snapshot_content));
    let signature = authority.sign(&content_hash)?;

    let genesis = JournalEntry::Snapshot {
        seq: snapshot_content.seq,
        cursor: snapshot_content.cursor,
        materialized_state: snapshot_content.materialized_state,
        prev_hash: content_hash,              // self-referential
        authority_signature: Some(signature),
    };

    // 3. Append genesis block
    journal.append(genesis)?;

    // 4. Trim entries BEFORE the genesis block
    journal.trim_before(snapshot_content.seq)?;

    // 5. Post-condition: journal starts with a self-validating Snapshot
    //    All subsequent entries chain from it normally.
    Ok(())
}
```

**Why this specific shape:** The self-referential `prev_hash` is the key insight. Normal entries hash the previous entry. The Epoch Genesis Block hashes its own content (excluding the hash field) — making it a self-validating root that doesn't depend on any prior entry. The `authority_signature` provides external attestation that the materialized state is correct. After compaction, the journal starts with a verified snapshot + all subsequent entries. Verification walks the chain from the genesis block forward. Applicable to any append-only log that needs compaction: event stores, blockchain-lite systems, audit trails, chat history archives.

**Source:** Workflow Engine Durability plan, Section 8a (Snapshot variant), Requirement 10

---

### Pattern 65: Speculative-Taint Propagation (Offline Optimistic Writes)

**What it solves:** A device goes offline. The user continues working — mutations are applied locally (optimistic). When the device syncs, the authority may reject some mutations (conflict with another device's writes). Which local entries must be rolled back? Not just the rejected entry — any entry that DEPENDS on the rejected entry's output is also tainted.

**L055 chain:** Tainted entries remain after rollback → dependent entries used rejected entry's output → **deepest root: no mechanism tracks which entries depend on unconfirmed ancestors. Need a taint counter that propagates through the dependency chain.**

```rust
// Every journal entry has a speculative_depth field:
// 0 = confirmed (CommitConfirmed received from Authority)
// N = depends on N unconfirmed ancestors

// When writing offline:
fn append_speculative(journal: &mut Journal, entry: JournalEntry) {
    let depth = if journal.has_unconfirmed_ancestors(&entry) {
        journal.max_ancestor_depth(&entry) + 1
    } else {
        1  // First speculative entry in chain
    };
    journal.append_with_depth(entry, depth);
}

// When Authority confirms:
fn on_commit_confirmed(journal: &mut Journal, confirmed_seq: u64) {
    // Reduce speculative_depth of all entries that depended on this one
    for entry in journal.entries_after(confirmed_seq) {
        if entry.traces_to(confirmed_seq) {
            entry.speculative_depth = entry.speculative_depth.saturating_sub(1);
        }
    }
}

// When Authority rejects:
fn on_commit_rejected(journal: &mut Journal, rejected_seq: u64, rollback_to: u64) {
    // Discard ALL entries tracing to the rejected entry
    journal.retain(|entry| {
        if entry.seq <= rollback_to {
            true  // Before divergence point — keep
        } else if entry.traces_to(rejected_seq) {
            false // Tainted — discard
        } else {
            true  // Independent of rejected entry — keep
        }
    });
    // Reset cursor to last CommitConfirmed position
    journal.set_cursor(rollback_to);
}

// SQL schema:
// speculative_depth INTEGER NOT NULL DEFAULT 0
// -- 0 = committed, >0 = depends on N unconfirmed ancestors
```

**Why this specific shape:** The `speculative_depth` counter is a lightweight alternative to branch isolation (which requires maintaining parallel timelines). Depth 0 = confirmed truth. Depth > 0 = speculative. On rejection, the `traces_to()` check follows the dependency chain and discards everything tainted — not just the rejected entry, but all entries that used its output. On confirmation, depth is decremented. When all ancestors are confirmed, depth reaches 0. Applicable to any optimistic-write system: collaborative editors, offline-first apps, distributed databases, CRDTs with server validation.

**Source:** Workflow Engine Durability plan, Section 8a (PendingCommit/CommitRejected variants), Requirement 22, CT6

---

### Pattern 66: Execution Locus for Non-Idempotent Operations

**What it solves:** A workflow step calls an external API (send email, charge credit card, trigger webhook). The device executes the call offline and records the result. On sync, the authority also has the step queued. The call runs twice — two emails sent, two charges made. The fundamental problem: non-idempotent operations cannot be safely executed by both device and authority.

**L055 chain:** Duplicate side effect → both device and authority executed the call → **deepest root: the execution location (locus) of non-idempotent operations must be singular. Either the device executes OR the authority executes, never both.**

```rust
// Device-side: record INTENT, not RESULT
fn execute_step_offline(step: &WorkflowStep, journal: &mut Journal) {
    match step.primitive {
        // Idempotent: device executes locally, records result
        Primitive::Transact(mutations) => {
            let result = local_db.transact(mutations);
            journal.append(JournalEntry::StepCompleted {
                output: result,
                ..
            });
        }

        // NON-IDEMPOTENT: device records intent, does NOT execute
        Primitive::CallExternal(request) | Primitive::Embodiment(command) => {
            // Record what WOULD be done, not what WAS done
            journal.append(JournalEntry::PendingCommit {
                intent: PrimitiveIntent::from(&step.primitive),
                expected_result: step.optimistic_result(),  // workflow continues with this
                speculative_depth: 1,  // Pattern 65
                ..
            });
            // Workflow continues locally using expected_result
            // Actual execution happens on Authority during sync
        }
    }
}

// Authority-side: execute the intent on sync
fn on_sync_pending_commit(intent: &PrimitiveIntent, authority: &Authority) -> SyncResult {
    match intent {
        PrimitiveIntent::CallExternal(request) => {
            // Authority executes the HTTP call — SINGLE execution point
            let result = authority.call_external(request)?;
            SyncResult::CommitConfirmed { actual_result: result }
        }
        PrimitiveIntent::Embodiment(command) => {
            let result = authority.spawn_process(command)?;
            SyncResult::CommitConfirmed { actual_result: result }
        }
        PrimitiveIntent::Transact(_) => {
            // Idempotent — authority validates and confirms
            SyncResult::CommitConfirmed { actual_result: intent.expected_result() }
        }
    }
}
```

**Why this specific shape:** The split is along the idempotency boundary: idempotent operations (database writes) can be executed by the device and validated by the authority. Non-idempotent operations (HTTP calls, process spawns, emails) are recorded as intent by the device and executed by the authority. The device continues locally using `expected_result` (optimistic) — if the authority's actual result differs, the `CommitRejected` path (Pattern 65) handles rollback. This prevents the "ran twice on sync" bug class entirely. Applicable to any system with offline-capable mutation: background sync, queue processing, workflow orchestration, offline-first apps.

**Source:** Workflow Engine Durability plan, Section 3.7, Requirement 25, MACP Round 4

---

### Pattern 67: Hybrid Logical Clock (HLC) — Causal Ordering

**What it solves:** Two devices modify the same workflow offline. Both sync to the authority. Which happened first? Wall clocks are unreliable (different timezones, NTP skew, clock rollback). Lamport clocks provide causal ordering but lose physical time information. HLC combines both — physical time when clocks agree, logical ordering when they don't.

**L055 chain:** Wrong conflict resolution → events ordered incorrectly → wall clocks disagreed → **deepest root: distributed devices cannot agree on a total ordering using physical time alone. Need a clock that preserves causality without requiring synchronization.**

```rust
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
struct HybridLogicalClock {
    /// Physical component — milliseconds since epoch.
    /// Tracks wall clock but NEVER goes backwards.
    wall_ms: u64,
    /// Logical component — disambiguates events at the same wall_ms.
    /// Incremented when wall clock hasn't advanced.
    logical: u32,
    /// Device ID — final tie-break when HLC is identical.
    device_id: DeviceId,
}

impl HybridLogicalClock {
    /// Generate a new timestamp for a local event
    fn now(&mut self) -> Self {
        let physical = system_time_ms();
        if physical > self.wall_ms {
            self.wall_ms = physical;
            self.logical = 0;
        } else {
            // Wall clock hasn't advanced (or went backwards) — increment logical
            self.logical += 1;
        }
        self.clone()
    }

    /// Merge with a received timestamp (on sync)
    fn receive(&mut self, remote: &HybridLogicalClock) {
        let physical = system_time_ms();
        if physical > self.wall_ms && physical > remote.wall_ms {
            self.wall_ms = physical;
            self.logical = 0;
        } else if self.wall_ms == remote.wall_ms {
            self.logical = self.logical.max(remote.logical) + 1;
        } else if remote.wall_ms > self.wall_ms {
            self.wall_ms = remote.wall_ms;
            self.logical = remote.logical + 1;
        } else {
            self.logical += 1;
        }
    }
}

// Conflict resolution tie-break stack:
// 1. Compare HLC (PartialOrd — wall_ms first, then logical)
// 2. If HLC identical: lexicographic sort of device_id (deterministic, arbitrary)
fn resolve_conflict(a: &JournalEntry, b: &JournalEntry) -> Winner {
    match a.hlc.cmp(&b.hlc) {
        Ordering::Less => Winner::A,    // A is causally earlier
        Ordering::Greater => Winner::B,
        Ordering::Equal => {
            // HLC tie — use device_id as deterministic tie-breaker
            if a.hlc.device_id < b.hlc.device_id { Winner::A } else { Winner::B }
        }
    }
}
```

**Why this specific shape:** HLC gives you the best of both worlds: when clocks agree (the common case), `wall_ms` provides human-meaningful timestamps. When clocks disagree or events happen faster than clock resolution, the `logical` counter provides total ordering. The `device_id` as final tie-break handles the edge case of truly simultaneous events across devices — the resolution is arbitrary but deterministic (both devices resolve the same way). The `receive()` method ensures causality: if Device A sends to Device B, B's HLC will be strictly greater than A's timestamp for that message. Applicable to any distributed system: collaborative editors, multi-device sync, distributed databases, P2P protocols.

**Source:** Workflow Engine Durability plan, Section 8a (hlc field), Requirement 21

---

### Pattern 68: Content-Addressable Storage (CAS) for Log Payloads

**What it solves:** A journal entry (Pattern 63) records the output of a workflow step. Some outputs are large (LLM responses: 100KB+, file contents: megabytes). Embedding large payloads directly in the journal bloats the log, slows replay, and wastes space when the same payload appears in multiple entries. The journal should hold pointers, not payloads.

**L055 chain:** Journal bloated and slow → large payloads embedded in entries → **deepest root: the journal conflates the event record (small, structural) with the event payload (large, opaque). Separate them — pointer in the log, payload in a sidecar store.**

```rust
/// Pointer to a large payload stored in CAS
struct ExternalRef {
    hash: [u8; 32],       // SHA-256 of payload bytes — content address
    size_bytes: u64,       // original payload size (for pre-allocation)
    media_type: String,    // MIME type (deserialization hint)
}

impl ExternalRef {
    fn store(payload: &[u8], media_type: &str, cas: &CasStore) -> Self {
        let hash = sha256(payload);
        cas.put(&hash, payload, media_type);  // idempotent — same hash = same content
        Self { hash, size_bytes: payload.len() as u64, media_type: media_type.to_string() }
    }

    fn load(&self, cas: &CasStore) -> Result<Vec<u8>> {
        let data = cas.get(&self.hash)?;
        // Verify integrity — content must match hash
        assert_eq!(sha256(&data), self.hash, "CAS integrity violation");
        Ok(data)
    }
}

// In journal entries, output is typed OR ExternalRef:
enum StepOutput {
    Inline(TypedOutput),                    // small payloads — directly in journal
    External(ExternalRef),                  // large payloads — in CAS sidecar
}
```

```sql
-- CAS blob store (sidecar to journal table)
CREATE TABLE cas_blobs (
    hash BLOB PRIMARY KEY,            -- SHA-256 content address
    data BLOB NOT NULL,               -- raw payload bytes
    size_bytes INTEGER NOT NULL,
    media_type TEXT NOT NULL,
    created_at TEXT NOT NULL           -- ISO 8601
);

-- Sync rule: journal deltas + missing CAS blobs replicated together.
-- Authority and device both maintain cas_blobs.
-- Deduplication is automatic — same content = same hash = single row.
```

**Why this specific shape:** Content-addressability provides three properties for free: (1) **Deduplication** — if the same LLM response appears in 10 workflow steps, it's stored once. (2) **Integrity** — the hash IS the address. Corruption is detectable by recomputing the hash. (3) **Sync efficiency** — during sync, the authority sends only CAS hashes the device is missing, not full payloads. The `StepOutput` enum lets the system choose inline vs external per-entry based on payload size. Applicable to any append-only log with variable payload sizes: event stores, audit trails, chat history, CI/CD build logs.

**Source:** Workflow Engine Durability plan, Section 8a (ExternalRef), Section 8b (cas_blobs schema)

---

### Pattern 69: Parameterized Query Firewall (SQL Injection Elimination)

**What it solves:** The entire category of SQL injection. Not "handle SQL injection carefully" — structurally eliminate it by making string interpolation into SQL physically impossible at the data access layer.

**L055 chain:** SQLi possible → user input reaches SQL execution context → query is assembled by string concatenation → **deepest root: code and data share the same channel (the SQL string). Separate them — parameterized binding makes injection physically impossible regardless of input content.**

```rust
/// YOUR_SYSTEM/src/persistence/queries.rs
///
/// Pattern: All queries go through a typed query builder that only accepts
/// bound parameters — never raw string interpolation.
/// Configure: Replace column/table names. The SHAPE (no raw SQL assembly) is the primitive.

pub struct QueryBuilder {
    sql: String,
    params: Vec<rusqlite::types::Value>,
}

impl QueryBuilder {
    /// Append a literal SQL fragment (fixed at compile time — no user data here)
    pub fn literal(mut self, fragment: &'static str) -> Self {
        self.sql.push_str(fragment);
        self
    }

    /// Bind a user-supplied value as a parameterized placeholder — NEVER interpolated
    pub fn bind(mut self, value: impl Into<rusqlite::types::Value>) -> Self {
        self.sql.push('?');
        self.params.push(value.into());
        self
    }

    pub fn execute(self, conn: &rusqlite::Connection) -> rusqlite::Result<usize> {
        let mut stmt = conn.prepare(&self.sql)?;
        stmt.execute(rusqlite::params_from_iter(self.params))
    }

    pub fn query_rows<T>(
        self,
        conn: &rusqlite::Connection,
        row_mapper: impl Fn(&rusqlite::Row) -> rusqlite::Result<T>,
    ) -> rusqlite::Result<Vec<T>> {
        let mut stmt = conn.prepare(&self.sql)?;
        let rows = stmt.query_map(rusqlite::params_from_iter(self.params), row_mapper)?;
        rows.collect()
    }
}

// Usage — the API shape makes wrong code harder to write than right code (SP8):
let results = QueryBuilder { sql: String::new(), params: vec![] }
    .literal("SELECT id, name FROM entities WHERE workspace_id = ")
    .bind(workspace_id)
    .literal(" AND type_id = ")
    .bind(type_id)
    .query_rows(&conn, |row| Ok((row.get(0)?, row.get(1)?)))?;

// IMPOSSIBLE to inject via this API — user data only flows through .bind(), never .literal()
// .literal() only accepts &'static str — compiler rejects any runtime string
```

**Why this specific shape:** The `&'static str` constraint on `.literal()` is the structural guarantee — the compiler enforces that only compile-time-known SQL fragments reach the query, not runtime user data. This is stronger than convention or code review: it is a type error to pass user input to `.literal()`. Combined with SP8 (secure by default), the query API makes the wrong thing a compile error.

**Source:** Application Layer Security additions (2026-03-04), derived from 1000x-security-protocol.md application layer section.

---

### Pattern 70: Auth-Ownership Query Coupling (IDOR Elimination)

**What it solves:** The entire category of Insecure Direct Object Reference (IDOR) — users accessing other users' data by supplying a different ID. Not "check authorization before the query" — structurally impossible to fetch a resource without the ownership predicate baked into the query itself.

**L055 chain:** IDOR possible → ownership check is separate from data fetch → check can be skipped or reordered → **deepest root: authorization and data access are two separate operations. Couple them into one — a query that cannot return data the caller doesn't own, regardless of ID supplied.**

```rust
/// Pattern: Every data-access function takes an authenticated principal as a
/// first-class argument and embeds ownership in the WHERE clause.
/// There is no "fetch by ID without principal" function in the public API.

#[derive(Debug, Clone)]
pub struct AuthenticatedPrincipal {
    pub user_id: String,
    pub workspace_id: String,
    pub roles: Vec<Role>,
}

pub struct EntityStore;

impl EntityStore {
    /// The ONLY way to fetch an entity. Principal is non-optional.
    /// Ownership is a WHERE predicate, not a post-fetch check.
    pub fn get_by_id(
        conn: &rusqlite::Connection,
        entity_id: &str,
        principal: &AuthenticatedPrincipal,  // caller identity — structurally required
    ) -> Result<Option<Entity>> {
        QueryBuilder { sql: String::new(), params: vec![] }
            .literal("SELECT * FROM entities WHERE id = ")
            .bind(entity_id)
            .literal(" AND workspace_id = ")          // ← ownership predicate
            .bind(&principal.workspace_id)             //   baked into every query
            .literal(" AND owner_user_id = ")
            .bind(&principal.user_id)
            .literal(" LIMIT 1")
            .query_rows(conn, Entity::from_row)?
            .into_iter().next()
            .pipe(Ok)
    }

    /// List — ownership predicate applied before LIMIT/OFFSET, not after
    pub fn list_by_type(
        conn: &rusqlite::Connection,
        type_id: &str,
        principal: &AuthenticatedPrincipal,
        page: Pagination,
    ) -> Result<Vec<Entity>> {
        QueryBuilder { sql: String::new(), params: vec![] }
            .literal("SELECT * FROM entities WHERE type_id = ")
            .bind(type_id)
            .literal(" AND workspace_id = ")
            .bind(&principal.workspace_id)
            .literal(" ORDER BY created_at DESC LIMIT ")
            .bind(page.limit)
            .literal(" OFFSET ")
            .bind(page.offset)
            .query_rows(conn, Entity::from_row)
    }
}

// There is no EntityStore::get_by_id_unsafe() or get_by_id_admin().
// Admin access is a different AuthenticatedPrincipal with workspace_id = GLOBAL_ADMIN_SCOPE.
// The shape is the same — ownership is still a WHERE predicate, just with a wider scope.
```

**Why this specific shape:** Making `AuthenticatedPrincipal` a required parameter (not `Option<>`) means the compiler enforces that no call site can "forget" to pass the caller's identity. The SQL includes ownership in the WHERE clause — not as a post-fetch check — which means the database engine itself enforces it. A user supplying a foreign entity ID receives an empty result, not a permission error (which would confirm the ID exists — user enumeration). Combines with Pattern 69 (parameterized queries) for full injection + IDOR elimination.

**Source:** Application Layer Security additions (2026-03-04), derived from IDOR structural analysis.

---

### Pattern 71: Secret Isolation Architecture (Credential Boundary)

**What it solves:** The entire category of accidentally committed secrets, hardcoded API keys, and credentials in source code. Not "be careful with secrets" — structurally separate the code artifact from the credentials artifact so they cannot coexist in the same file.

**L055 chain:** Secrets end up in code → secrets and code are written in the same files → no structural boundary between them → **deepest root: secrets and code share the same artifact (source files). Separate artifacts entirely — secrets live in a layer the code never writes to and git never sees.**

```rust
/// Pattern: A typed `Secrets` struct loaded exclusively from the environment
/// at boot, with a validation method that fails loudly if any required
/// secret is missing. The rest of the codebase receives `Arc<Secrets>` —
/// it never calls std::env::var() directly.

#[derive(Clone)]
pub struct Secrets {
    pub db_url: String,
    pub jwt_secret: String,             // min 32 bytes enforced in validate()
    pub external_api_key: String,
    pub webhook_signing_secret: String,
}

#[derive(Debug)]
pub enum SecretError {
    Missing { key: &'static str },
    TooShort { key: &'static str, min_len: usize, actual_len: usize },
}

impl Secrets {
    /// The ONLY place std::env::var() is called in the entire codebase.
    /// Called once at process boot. Fails fast if anything is missing.
    pub fn load_from_env() -> Result<Self, SecretError> {
        let secrets = Self {
            db_url: require_env("DATABASE_URL")?,
            jwt_secret: require_env("JWT_SECRET")?,
            external_api_key: require_env("EXTERNAL_API_KEY")?,
            webhook_signing_secret: require_env("WEBHOOK_SIGNING_SECRET")?,
        };
        secrets.validate()?;
        Ok(secrets)
    }

    fn validate(&self) -> Result<(), SecretError> {
        // Enforce minimum lengths — short secrets fail here, not at runtime
        if self.jwt_secret.len() < 32 {
            return Err(SecretError::TooShort {
                key: "JWT_SECRET", min_len: 32, actual_len: self.jwt_secret.len()
            });
        }
        Ok(())
    }
}

fn require_env(key: &'static str) -> Result<String, SecretError> {
    std::env::var(key).map_err(|_| SecretError::Missing { key })
}

// At boot:
let secrets = Arc::new(Secrets::load_from_env().expect("required secrets missing — check .env"));

// Downstream: functions receive Arc<Secrets>, never call std::env::var() themselves
// grep -r "std::env::var" should return ONLY this file
```

```
// .gitignore — structural enforcement (B6 from sanitize hook)
.env
.env.*
*.pem
*.key
*.p12
*.pfx
credentials.*
secrets.*
*_secret.txt
*_key.txt
```

**Why this specific shape:** `grep -r "std::env::var"` returning only ONE file is the audit test — any other match is a violation. The `Secrets` struct is the SSOT for all credentials; the type system makes it impossible to use a secret without going through `Arc<Secrets>`. `load_from_env()` failing at boot is intentional — a missing secret at startup is a configuration error, not a runtime error to recover from. This pattern pairs with the pre-commit-sanitize hook (which blocks B2/B4 patterns) to create defense-in-depth: code structure prevents secrets from being written, git hook prevents them from being committed if they somehow appear.

**Source:** Application Layer Security additions (2026-03-04), derived from secrets isolation structural analysis.

---

### Pattern 72: AUTOINCREMENT PK with UUID Secondary Key (Monotonic Queue Ordering)

**What it solves:** When a table needs both monotonic ordering (for FIFO/priority queue claim queries) AND a UUID identifier (for idempotency, API access, external reference), the naive approach creates a separate "sequence generator" table with `INTEGER PRIMARY KEY AUTOINCREMENT`, then does a two-phase INSERT: insert into generator → read `last_insert_rowid()` → insert into main table with the sequence value. This is unnecessary indirection.

**L055 chain:** Two-table INSERT for every queue publish → separate sequence table exists → main table uses `TEXT PRIMARY KEY` (UUID) so can't use AUTOINCREMENT → **deepest root: conflating "primary key" with "external identifier." The primary key should serve the table's PRIMARY access pattern (ordering), not the secondary pattern (external reference).**

```sql
-- WRONG: Separate sequence generator table (unnecessary indirection)
CREATE TABLE work_queue (
    id TEXT PRIMARY KEY,           -- UUID for external reference
    seq INTEGER NOT NULL,          -- populated from separate table
    topic TEXT NOT NULL,
    payload BLOB NOT NULL,
    ...
);
CREATE TABLE work_queue_seq (seq INTEGER PRIMARY KEY AUTOINCREMENT);
-- Every publish: INSERT INTO work_queue_seq → last_insert_rowid() → INSERT INTO work_queue

-- RIGHT: AUTOINCREMENT on PK, UUID as secondary unique key
CREATE TABLE work_queue (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,  -- monotonic ordering IS the PK
    id TEXT UNIQUE NOT NULL,                -- UUID for external reference/idempotency
    topic TEXT NOT NULL,
    payload BLOB NOT NULL,
    ...
);
-- Every publish: INSERT INTO work_queue (id, topic, ...) VALUES (?, ?, ...)
-- seq auto-populates. One table, one INSERT, zero indirection.
```

**Why this specific shape:** SQLite's `AUTOINCREMENT` only works on `INTEGER PRIMARY KEY` — it cannot be applied to a non-PK column. The key insight is that for queue tables, the PRIMARY access pattern is `ORDER BY seq ASC` (claim queries), not `WHERE id = ?` (point lookups). Making `seq` the PK aligns the physical storage with the primary access pattern. The UUID `id` is used for ack/nack/status-check operations — a `UNIQUE` constraint gives it an index for O(log n) point lookups, identical performance to a PK. The partial index `WHERE claimed_by IS NULL AND status = 'pending'` on `(topic, priority DESC, seq ASC)` uses the PK's B-tree order directly — no secondary index scan needed. This pattern applies to any table where ordering is the primary concern and external identity is secondary: work queues, event logs, audit trails, outbox tables. Companion to Pattern 53 (AUTOINCREMENT Cursor Schema) which establishes the monotonic guarantee; this pattern adds the UUID secondary key design.

**Source:** Extension System plan schema audit (2026-03-11), Fix 290. Discovered during audit of `system_queue` + `system_queue_seq` table pair.

---

### Pattern 73: Type-Erased Capability Registry (O(1) Capability Wiring)

**What it solves:** When multiple dispatch paths (trigger handler, WebSocket handler, build pipeline, CLI, future paths) each need access to infrastructure capabilities (journal backend, reference resolver, local executor, credentials vault, etc.), each dispatch path gets individual fields threaded through manually. Adding a new capability requires updating every dispatch path's struct, constructor, and spawn site — O(N dispatch paths × M capabilities). This is the same anti-pattern as building N separate subscribers instead of one bus (L069).

**L055 chain:** New capability not available in trigger handler → TriggerHandler struct doesn't have the field → field was never added to TriggerHandler's constructor → TriggerHandler was built with individual capability fields, same as DispatchContext, same as prepare-source-db → each dispatch path independently enumerates capabilities → **deepest root: capabilities are individually-named struct fields instead of a self-describing registry. Adding capability N+1 requires updating every struct that needs it.**

```rust
// WRONG: Each dispatch path has individual fields (LEGO — grows O(N×M))
struct TriggerHandler {
    backend: Arc<dyn WriteBackend>,
    registry: Arc<dyn ResourceRegistry>,
    local_executor: Option<Arc<dyn LocalEmbodimentExecutor>>,
    reference_resolver: Option<Arc<ReferenceResolver>>,
    journal_backend: Option<Arc<dyn KernelJournalBackend>>,
    // ... add field for every new capability forever, in every dispatch path
}

// RIGHT: One opaque registry, constructed once, shared everywhere (Clay — O(1))
struct CapabilityRegistry {
    inner: HashMap<TypeId, Arc<dyn Any + Send + Sync>>,
}

impl CapabilityRegistry {
    /// Register a capability by its trait type. Called once at daemon startup.
    pub fn register<T: Send + Sync + 'static>(&mut self, capability: Arc<T>) {
        self.inner.insert(TypeId::of::<T>(), capability);
    }

    /// Retrieve a capability. Primitives call this at dispatch time.
    pub fn get<T: Send + Sync + 'static>(&self) -> Option<Arc<T>> {
        self.inner.get(&TypeId::of::<T>())
            .and_then(|any| any.clone().downcast::<T>().ok())
    }
}

// Every dispatch path receives the same opaque Arc<CapabilityRegistry>
struct TriggerHandler {
    trigger_index: Arc<Mutex<TriggerIndex>>,
    config: ExtensionSystemConfig,
    capabilities: Arc<CapabilityRegistry>,  // ONE field, all capabilities
}

// Primitives pull what they need at dispatch time:
fn execute_journal_append(ctx: &DispatchContext) -> Result<...> {
    let journal = ctx.capabilities.get::<dyn KernelJournalBackend>()
        .ok_or_else(|| structured_error("journal_backend not registered"))?;
    // ...
}
```

**Why this specific shape:** The capability registry is the host-manifest pattern (line 50: `capabilities: Vec<String>`) applied to Rust trait objects. The host doesn't have a field per capability — it has a generic list. Adding a new host capability = add a string. Adding a new infrastructure capability = one `registry.register()` call at startup. Every dispatch path gets it for free because they all hold the same `Arc<CapabilityRegistry>`. The registry never changes shape. Primitives self-describe what they need by calling `get::<T>()` — the registry doesn't know or care what primitives exist. L090: the handler never enumerates what it handles.

**L069 closure test:** `compose(any_dispatch_path, any_capability)` → works for free. New dispatch path gets all capabilities automatically (receives `Arc<CapabilityRegistry>`). New capability reaches all dispatch paths automatically (registered once). No struct changes, no constructor changes, no call site changes. Closed under composition.

**Source:** CSS compilation pipeline session (2026-03-17). Discovered when adding `journal_backend` to TriggerHandler required updating 3 call sites — the same O(N) smell as building N separate subscribers.

---

## Non-Obvious Insights

**Why these patterns survived 80+ audit rounds**

Every pattern in this document was challenged by at least 2 independent AI models (GPT-5, Gemini 3 Pro) in adversarial convergence rounds. Patterns that were "obvious but wrong" were eliminated. What survived are patterns where the obvious approach fails and the correct approach is counterintuitive.

**The ingress validation insight**

The instinct is to validate at every layer ("defense in depth"). The 1000x insight: validate ONCE at ingress, then trust the canonical store. N-layer validation creates N places where validation logic can diverge. Ingress-only validation creates ONE place (SSOT). "Defense in depth" for data validation is actually "multiple sources of truth for validation rules."

**The type-system enforcement insight**

Flags (`is_persistent: bool`) create runtime categories. Types (`SessionKeySlot` vs `PersistentKeySlot`) create compile-time categories. The difference: a flag can be ignored. A missing method is a compile error. Every security boundary that can be expressed as a type difference SHOULD be.

**The fsync amortization insight**

Individual fsync is 5ms on SSD. 200 fsyncs/second is the hardware ceiling. Group commit turns this into 200 × 1000 = 200,000 writes/second at the same hardware cost. The improvement is not algorithmic — it's batching. This is the single biggest performance lever for any write-heavy system.

**The canonical bytes insight**

JSON `{"a":1,"b":2}` and `{"b":2,"a":1}` are semantically identical but byte-different. If you sign one and verify the other, verification fails. This isn't a bug — it's a structural property of non-canonical serialization. Canonical CBOR (sorted keys, deterministic encoding) eliminates this entire category.

---

## Common Mistakes

**Using `SystemTime::now()` directly for security checks**

What happens: attacker rolls back OS clock, expired lease becomes valid. Why: `SystemTime::now()` is mutable by device owner — it's Society, not Physics. Fix: use Pattern 4 (SP3 High-Water Mark): `effective_time = MAX(clock, hwm, issued_at)`.

**Embedding signature inside the signed payload**

What happens: signing ambiguity — "what exactly was signed?" creates verification edge cases. Why: `{ data: {...}, signature: "..." }` means the signature field is included in the bytes being signed — circular dependency. Fix: use Pattern 14 — detached `.sig` alongside the payload, never embedded.

**Unbounded broadcast channel**

What happens: slow client holds old messages in memory → server OOM. Why: default `broadcast::channel(N)` with large N pins memory proportional to N × message_size × slow_client_count. Fix: use Pattern 7 — capacity derived from RAM budget, lagged clients get SYNC_REQUIRED.

**Synchronous FFI in async executor**

What happens: SQLite query blocks tokio worker thread → all other tasks on that thread stall → heartbeats miss → connections drop. Why: `rusqlite` is synchronous C-FFI, and `await` points can't yield during C calls. Fix: wrap ALL synchronous FFI in `tokio::task::spawn_blocking()` (Pattern 3).

**Flags instead of types for trust boundaries**

What happens: `if tier == "C" { /* don't persist */ }` — but someone forgets the check in a new code path → session data persisted. Why: flags require discipline; types require the compiler. Fix: use Pattern 15 — Tier C type doesn't have persist() method.

**Using `send().await` on a bounded MPSC queue**

What happens: write queue fills up → handler blocks → enough blocked handlers starve the Tokio executor → ALL connections freeze (reads, pings, heartbeats). Why: `send().await` creates a dependency cycle — the sender needs the receiver to drain, but the receiver needs the sender's task to yield. Fix: use Pattern 20 — `try_send()` returns immediately with `SYSTEM_OVERLOAD`, client retries with backoff.

**Forward-only subscription indexes**

What happens: client disconnects → system must scan ALL subscription groups to find and remove this client → O(total_topologies) per disconnect → mass disconnects deadlock the system for seconds. Why: single-direction indexes force global scans. Fix: use Pattern 22 — maintain a reverse-index (`active_subscriptions: HashSet`) per client, updated in lockstep with the forward index.

**Using live cache for historical replay**

What happens: client reconnects after being offline → server replays missed transactions → but deleted entities have been purged from the live routing cache → historical deltas silently dropped → ghost entities immortalized on client. Why: the live cache reflects NOW, not the state at each historical commit. Fix: use Pattern 19 — embed `historical_routing_facts` in each EntityChange at commit time.

---

## Quick Reference

1. **Errors**: Enum + `code_string()` + `is_retryable()` + `is_fatal()` + `remediation()` (Pattern 1)
2. **State machine**: Enum states + transition method + `allowed_operations()` per state (Pattern 2)
3. **Concurrency**: Semaphore at `pool_size/2` + lock ordering documented + `spawn_blocking` for FFI (Pattern 3)
4. **Time security**: `effective_time = MAX(clock, hwm, issued_at)` persisted atomically (Pattern 4)
5. **Config**: Single struct + defaults + ranges + rationale + `validate()` at boot (Pattern 5)
6. **Risk**: FMEA table: Boundary × Failure Mode × S×P×D = RPN. P0 >300 blocks deploy (Pattern 6)
7. **Backpressure**: Bounded channel from RAM budget + lag → SYNC_REQUIRED + per-send timeout (Pattern 7)
8. **Reconnect**: Exponential backoff + cryptographic jitter. Reset on success (Pattern 8)
9. **SSRF**: Resolve → Validate IP → Pin address. Three steps, this order (Pattern 9)
10. **Durability**: Group commit: accumulate N writes → 1 fsync → broadcast. CRC32 framing (Pattern 10)
11. **Reducers**: Pure trait `(state, input) → state`. Registry routing. Panic recovery (Pattern 11)
12. **Validation**: NaN guard + size guard + future timestamp guard. Once at ingress (Pattern 12)
13. **Red team**: 6 rounds escalating attacker capability. Each round → structural fix (Pattern 13)
14. **Signatures**: Canonical CBOR + detached `.sig`. Never embed signature in payload (Pattern 14)
15. **Trust tiers**: Different types, not different flags. Tier C lacks persist() at compile time (Pattern 15)
16. **Acceptance criteria**: Setup → Action → Expected → Verification. Testable specs (Pattern 16)
17. **Rate limiting**: Per-client token bucket. Refill rate from config (Pattern 17)
18. **Cache eviction**: Workspace-scoped LRU + 15-min TTL on last disconnect. O(active), not O(ever_seen) (Pattern 18)
19. **Temporal causality**: Embed `historical_routing_facts` at commit time. Replay uses frozen snapshot, not live cache (Pattern 19)
20. **Queue backpressure**: `try_send()` at ingress, NEVER `send().await`. Full → `SYSTEM_OVERLOAD` immediately (Pattern 20)
21. **Transaction limits**: Max mutations per transact (5,000) + max entity bytes (64KB). Reject at ingress (Pattern 21)
22. **Disconnect cleanup**: Reverse-index `active_subscriptions` per client. O(subscriptions), not O(total_topologies) (Pattern 22)
23. **TCP hardening**: `TCP_NODELAY=true` + keepalive 15/5/3 via `socket2` per-socket before handoff (Pattern 23)
24. **Scope transitions**: Entity crosses visibility boundary → rewrite `Updated` as `Created` or `Deleted` (Pattern 24)
25. **Self-healing cache**: Intercept topology mutations in WriteSet → update cache BEFORE evaluating same batch (Pattern 25)
26. **Real-time revocation**: Inspect WriteSet for membership deletion → force-close WebSocket with 1008 (Pattern 26)
27. **Pre-delete capture**: SELECT routing metadata BEFORE DELETE (RETURNING can't JOIN) (Pattern 27)
28. **Canonical writes**: Ghost mutation rule — canonical writes proceed regardless of reply_channel state (Pattern 28)
29. **Cascade delete**: Parent + all derived entities in SAME transaction. Each generates its own WriteSet entry (Pattern 29)
30. **Bounded history**: `VecDeque` ring buffer with `pop_front`/`push_back`. Hot segment for reconnect catch-up (Pattern 30)
31. **Reconnect handoff**: Subscribe FIRST → capture cursor → paginated replay → drain buffer with dedup (Pattern 31)
32. **Full-duplex transport**: One trait unifies request/response + push + streaming. `request_id` multiplexing (Pattern 32)
33. **Daemon discovery**: Lockfile with `flock()` singleton + UDS primary + bearer token fallback (Pattern 33)
34. **Connection pooling**: Ref-counted, debounced close, explicit SSR mode split (`singleton` vs `per-request`) (Pattern 34)
35. **Graceful shutdown**: CancellationToken → broadcast 1001 → stop accept → drain MPSC → await Writer → flush TCP (Pattern 35)
36. **WAL snapshot**: Refresh snapshot before historical replay. Stale connections silently return incomplete data (Pattern 36)
37. **Handle anonymization**: BLAKE3 keyed MAC (not hash) of low-entropy names. Per-device key prevents dictionary attack (Pattern 37)
38. **Identity injection**: Server injects `actor_id` from JWT at ingress. Client schema has NO identity field (Pattern 38)
39. **Registry-first routing**: Check extensible registry FIRST with hard return. Non-extensible kinds in fixed match below (Pattern 39)
40. **In-process daemon**: Boot full daemon pipeline in mobile staticlib — MPSC + Writer + broadcast, in-process channel transport (Pattern 40)
41. **Batch broadcast**: `Arc<Vec<(WriteSet, Bytes)>>` — one broadcast send per group commit batch, not per individual write (Pattern 41)
42. **Device provisioning**: X25519 ECDH + QR out-of-band + sponsor Ed25519 signature + password gate at Step 5. Relay is dumb pipe (Pattern 42)
43. **Key hierarchy**: MK (password) → KEK (device) → DEK (per-secret). Password change = re-wrap KEK only, O(1) (Pattern 43)
44. **XOR mask password change**: `delta = scrypt(old) XOR scrypt(new)`, server applies to all masks blindly. Zero-knowledge (Pattern 44)
45. **Zero-knowledge sync**: Server stores `{id, version, ciphertext}` only. Zero crypto operations server-side. Dumb blob store (Pattern 45)
46. **KDF parameter binding**: Argon2id params stored WITH wrapped key. Client uses exact params. No fallback to weaker KDF (Pattern 46)
47. **Sleep-wake detection**: `tickDelta > 2× interval` = OS just woke up → probe, don't kill. Prevents reconnect storms (Pattern 47)
48. **Payload pre-validation**: `effectiveMaxPayload = min(consumer, platform, 64MB)` — reject before WebSocket send (Pattern 48)
49. **Topology cohort serialization**: Group clients by subscription topology → serialize ONCE per cohort → `Arc<Bytes>` broadcast. O(topologies) not O(clients) (Pattern 49)
50. **Cohort snapshot**: ONE global `Arc<CohortSnapshot>` refreshed every 1s — all hydrating clients share it. Prevents WAL growth (Pattern 50)
51. **Writer loop immortality**: `match` on every error, reply error, continue. NEVER `?` in DB writer loop — one bad tx must not crash the system (Pattern 51)
52. **HKDF operational keys**: Derive handle HMAC key, session MAC key from KEK via `HKDF-SHA256(kek, device_id, purpose)` — deterministic, survives restarts (Pattern 52)
53. **AUTOINCREMENT cursor**: `INTEGER PRIMARY KEY AUTOINCREMENT` — rowids survive VACUUM, never reused. Stable pagination cursors (Pattern 53)
54. **Post-reduce validation**: Validate NaN/Infinity AFTER user-defined reducer output, not just at ingress. Recursive deep check (Pattern 54)
55. **Unicode NFKD at KDF**: Normalize password to NFKD before Argon2id. NFC and NFD must produce same key (Pattern 55)
56. **Process umask**: `libc::umask(0o077)` as FIRST line of main(). Every file born 0600. OS-enforced, unforgettable (Pattern 56)
57. **SQLite boot pragmas**: EXCLUSIVE + WAL + NORMAL synchronous. Prevents ABI corruption + SSD wear (Pattern 57)
58. **rAF inbox queue**: Push deltas at network speed → rAF drains once per 16ms → ONE React commit per frame. Infinite TPS → 60 FPS (Pattern 58)
59. **Hydration tearing**: stagingCache + deltaQueue + atomic swap on full_end. Zero partial renders during chunked hydration (Pattern 59)
60. **Cancellation-unsafe sink**: Never `select!` on `SinkExt::send()`. Spawn dedicated drain task to decouple broadcast from TCP sender (Pattern 60)
61. **Auth token thunk**: `tokenProvider: () => Promise<string>` not static string. Fresh token on every reconnect. Prevents 4001 death spiral (Pattern 61)
62. **Circuit breaker FSM**: CLOSED→OPEN→HALF_OPEN with sliding window + minimum volume threshold. Permanent errors bypass breaker entirely (Pattern 62)
63. **Append-only journal SSOT**: Log is truth, accumulator is derived projection. Append + project, never mutate. Hash chain for tamper evidence (Pattern 63)
64. **Epoch genesis block**: Snapshot entry = new chain root. `prev_hash = SHA256(self)` + authority signature. Compact without breaking verification (Pattern 64)
65. **Speculative taint**: `speculative_depth: u32` tags unconfirmed entries. Rejection → discard all entries tracing to rejected ancestor (Pattern 65)
66. **Execution locus**: Device records intent in journal, authority executes non-idempotent side effects on sync. Prevents double-execution (Pattern 66)
67. **Hybrid logical clock**: `(physical_ms, counter, device_id)` — total ordering without central time server. Counter increments on same-ms events (Pattern 67)
68. **Content-addressable storage**: Large payloads stored by SHA-256 hash in sidecar table. Log holds `ExternalRef` pointer. Deduplicates naturally (Pattern 68)
69. **Parameterized query firewall**: `&'static str` on `.literal()` makes SQL injection a compile error — user data only flows through `.bind()`, never `.literal()` (Pattern 69)
70. **Auth-ownership query coupling**: `AuthenticatedPrincipal` is a required (non-optional) param on every data-access function. Ownership baked into WHERE clause — IDOR structurally impossible (Pattern 70)
71. **Secret isolation architecture**: One `Secrets` struct, one `load_from_env()` call at boot, zero `env::var()` elsewhere. Secrets/code in separate artifacts — grep-auditable (Pattern 71)
72. **AUTOINCREMENT PK + UUID secondary**: `seq INTEGER PRIMARY KEY AUTOINCREMENT` + `id TEXT UNIQUE NOT NULL`. Monotonic ordering as PK, UUID as secondary key. Eliminates separate sequence generator tables for queues (Pattern 72)
73. **Type-erased capability registry**: `HashMap<TypeId, Arc<dyn Any + Send + Sync>>` — capabilities self-register once at startup, every dispatch path receives the same opaque `Arc<CapabilityRegistry>`. New capability = one `.register()` call, zero struct/constructor changes anywhere. L090: handler never enumerates capabilities (Pattern 73)
74. **Deterministic quiescence**: Idle = `Semaphore::permits_available() == max_permits`, not polling or timers. System KNOWS it's idle mathematically, no heuristics (Pattern 74)
75. **Self-describing compiler**: Compiler config is 5 EEAF entity properties (cli_template, manifest_transport, output_mapping, error_extraction, source_medium). New language = one SQL INSERT, zero Rust (Pattern 75)
76. **Merkle closure hash**: `closure_hash(entity) = hash(source_hash, sorted(closure_hash(dep)))` bottom-up. Skip if `compiled_closure_hash == current_closure_hash` (Pattern 76)
77. **Bundle CAS inline**: Artifacts stored by Multihash in CAS. Envelope holds hash not bytes. Deduplication native to substrate (Pattern 77)
78. **Response file**: Compiler I/O via manifest.json file (entries_file), not CLI args. Handles 1000s of entry points without OS limits (Pattern 78)
79. **Intern GC**: Weak pointer table + periodic tombstone sweep. `Weak::upgrade()` is atomic. No TOCTOU on expiry (Pattern 79)
80. **Index snapshot delta**: Cold boot: full log scan → snapshot. Warm boot: snapshot → delta replay. O(delta) vs O(total). Gap check prevents stale snapshots (Pattern 80)

---

### Pattern 74: Deterministic Quiescence

**What it solves:** The entire category of "system claims it's idle but there's background work hidden in a queue somewhere." Idle state must be a mathematical fact, not a heuristic. A system is idle when `active_permit_count == 0`, provably.

**Source:** Compilation Semaphore (Task 0c), CAS GC gate (Task 5e)

**Example:**

```rust
/// Semaphore-based idle detection
/// The system is IDLE when permits_available == max_permits
///
/// Configure: Create a semaphore with capacity = max_concurrent_operations
/// Acquire at operation start, release on completion.
/// Query idleness via permits_available() == max_permits.

use tokio::sync::Semaphore;
use std::sync::Arc;

pub struct IdleDetectionSystem {
    semaphore: Arc<Semaphore>,
    max_permits: usize,
}

impl IdleDetectionSystem {
    pub fn new(max_concurrent: usize) -> Self {
        Self {
            semaphore: Arc::new(Semaphore::new(max_concurrent)),
            max_permits: max_concurrent,
        }
    }

    /// Acquire operation permit. Returns error if system would exceed max_concurrent.
    pub async fn acquire(&self) -> Result<OperationGuard, SystemError> {
        match self.semaphore.try_acquire() {
            Ok(permit) => Ok(OperationGuard { permit }),
            Err(_) => Err(SystemError::QueueFull),
        }
    }

    /// Is the system completely idle? (zero active operations)
    /// This is a mathematical fact, not a poll. Safe to query from any context.
    pub fn is_idle(&self) -> bool {
        // Semaphore's available_permits() is atomic
        self.semaphore.available_permits() == self.max_permits
    }

    /// Wait for all operations to complete (for graceful shutdown)
    pub async fn wait_until_idle(&self) {
        while !self.is_idle() {
            tokio::time::sleep(std::time::Duration::from_millis(10)).await;
        }
    }
}

pub struct OperationGuard {
    permit: tokio::sync::SemaphorePermit<'static>,
}

// OperationGuard is held for the lifetime of the operation.
// When dropped, the permit is released and semaphore count increases.
```

**Why this specific shape:** L055 chain: System claims it's idle but work happens in background → no visibility into work queue depth → must poll or use timers → timers are unreliable (false positives on slow systems) → **deepest root: idle state is determined by observation rather than structural fact**. Fix: idle is a mathematical property of the semaphore state, not a computed heuristic.

---

### Pattern 75: Self-Describing Compiler

**What it solves:** The entire category of "adding a new programming language requires code changes." Compiler configuration belongs in data, not code. Five properties describe any compiler's contract.

**Source:** Task 3b (batch compilation), Task 10 (non-JS compilers)

**The 5 configuration properties:**

```sql
-- EEAF entity for self-describing compiler configuration
-- This is Society data. The engine is Physics and doesn't know these languages exist.

INSERT INTO entity_types VALUES ('type:compiler_config', 'Compiler configuration');

INSERT INTO type_properties VALUES
  ('type:compiler_config', 'prop:compiler:cli_template', 'Command-line template with {input}, {output}, {manifest} placeholders'),
  ('type:compiler_config', 'prop:compiler:manifest_transport', 'How manifest.json is passed: stdin, file_arg, response_file'),
  ('type:compiler_config', 'prop:compiler:output_mapping', 'How to extract output paths from stdout/stderr or manifest'),
  ('type:compiler_config', 'prop:compiler:error_extraction', 'Regex patterns to parse error/warning lines'),
  ('type:compiler_config', 'prop:compiler:source_medium', 'Whether source is inline string or CAS blob reference');

-- Example: Rust compiler
INSERT INTO attribute_fact VALUES
  ('compiler:rust', 'type:type', 'type:compiler_config'),
  ('compiler:rust', 'prop:compiler:cli_template', '"rustc {input} -o {output} --manifest-path {manifest}"'),
  ('compiler:rust', 'prop:compiler:manifest_transport', '"file_arg"'),
  ('compiler:rust', 'prop:compiler:output_mapping', '"ARTIFACT: (.*)"'),
  ('compiler:rust', 'prop:compiler:error_extraction', '"error\\[([A-Z0-9]+)\\]: (.*)"'),
  ('compiler:rust', 'prop:compiler:source_medium', '"blob"');
```

**Why this specific shape:** L055 chain: Each language needs different CLI flags and output parsing → hardcode per-language in Rust → adding a language requires recompile + deploy → Society vocabulary leaks into engine code → **deepest root: compiler configuration (which languages exist, how to invoke them) is embedded in code instead of data**. Fix: configuration belongs in EEAF entities, engine reads generically via property access.

---

### Pattern 76: Merkle Closure Hash

**What it solves:** Detecting whether a compilation unit needs recompilation after its dependencies change. Idempotency guard: if the closure hash hasn't changed, skip recompile.

**Source:** Task 2 (closure hash computation)

**Algorithm:**

```rust
use sha2::{Sha256, Digest};

/// Merkle closure hash: bottom-up computation from source + sorted dependencies.
/// If entity_hash(B) changes and A imports B, then entity_hash(A) changes automatically.
///
/// This is the idempotency guard: recompilation is skipped if compiled_closure_hash == current_closure_hash
///
/// closure_hash(entity) = hash( source_code_hash || sorted(closure_hash(dependency1), closure_hash(dependency2), ...) )

pub fn compute_closure_hash(
    source_hash: &str,  // SHA256 of the source code
    dependency_hashes: Vec<&str>,  // closure_hashes of all imported entities
) -> String {
    let mut hasher = Sha256::new();

    // Include source hash
    hasher.update(source_hash.as_bytes());

    // Include dependency hashes in sorted order
    // Sorting ensures: reordering imports doesn't change hash, only actual content changes
    let mut sorted_deps = dependency_hashes;
    sorted_deps.sort();

    for dep_hash in sorted_deps {
        hasher.update(dep_hash.as_bytes());
    }

    format!("{:x}", hasher.finalize())
}

/// Idempotency: only recompile if hashes differ
pub fn should_recompile(
    entity_id: &str,
    current_closure_hash: &str,
    compiled_closure_hash: &str,
) -> bool {
    // Skip recompilation if hashes match (idempotency)
    current_closure_hash != compiled_closure_hash
}
```

**Why this specific shape:** L055 chain: Don't know which dependencies changed → recompile everything → slow incremental builds → compiler runs on every change → **deepest root: no way to detect whether compilation output is still valid**. Fix: hash is a cryptographic proof that source + all transitive dependencies haven't changed.

---

### Pattern 77: Bundle CAS Inline

**What it solves:** Compiled artifacts should be stored once per unique content, not per workspace or deployment. Content-addressable storage (CAS) deduplicates transparently.

**Source:** Task 4 (path conventions), Task 3c (CAS caching)

**Pattern:**

```rust
/// Bundle artifact stored by Multihash in CAS.
/// The envelope property holds the HASH, not the bytes.
/// Identical bundles across workspaces are stored once.

pub struct CompiledBundle {
    /// SHA256(artifact_bytes) as Multihash
    /// E.g., "sha2-256:abcd1234..."
    pub artifact_hash: String,

    /// Workspace ID (context for which this bundle exists)
    pub workspace_id: String,

    /// Metadata about what this bundle contains
    pub entries_count: usize,
    pub size_bytes: u64,
    pub created_at: u64,
}

impl CompiledBundle {
    /// Store bundle, get back the Multihash
    pub async fn store_to_cas(artifact_bytes: &[u8], cas: &CasBackend) -> Result<String> {
        let hash = compute_multihash(artifact_bytes);
        cas.write(&hash, artifact_bytes).await?;
        Ok(hash)
    }

    /// Retrieve artifact by hash (deduplication benefit)
    pub async fn load_from_cas(artifact_hash: &str, cas: &CasBackend) -> Result<Vec<u8>> {
        cas.read(artifact_hash).await
    }
}

fn compute_multihash(data: &[u8]) -> String {
    use sha2::{Sha256, Digest};
    let mut hasher = Sha256::new();
    hasher.update(data);
    let hash_bytes = hasher.finalize();
    // Multihash format: "sha2-256:<hex>"
    format!("sha2-256:{}", hex::encode(&hash_bytes))
}
```

**Why this specific shape:** L055 chain: Same bundle replicated across workspaces → storage bloat → CAS deduplication impossible if hash stored in envelope → **deepest root: envelope stores content, not content address**. Fix: envelope holds hash/reference, CAS holds content, identical content stored once.

---

### Pattern 78: Response File

**What it solves:** Compilers with thousands of entry points hit OS command-line argument length limits. Response files communicate via manifest.json instead.

**Source:** Task 3b (batch compilation)

**Pattern:**

```rust
/// Compiler manifest transport via response file
/// Instead of: rustc file1.rs file2.rs ... file999.rs (exceeds ARG_MAX)
/// Use: rustc @manifest.json (compact, no limits)

pub struct CompilerManifest {
    /// All source entry points for this compilation
    pub entries: Vec<CompilerEntry>,

    /// Output path where compiled artifacts should be written
    pub output_dir: String,

    /// Compiler-specific options (architecture, target, features)
    pub options: serde_json::Value,
}

pub struct CompilerEntry {
    /// Path or CAS hash of source
    pub source: String,

    /// Expected output artifact name
    pub artifact_name: String,

    /// Entry type (e.g., "module", "executable", "test")
    pub kind: String,
}

impl CompilerManifest {
    /// Write manifest to file, return path for passing to compiler
    pub fn write_to_file(&self, path: &str) -> std::io::Result<String> {
        let json = serde_json::to_string(self)?;
        std::fs::write(path, json)?;
        Ok(format!("@{}", path))  // Return as @response-file syntax
    }
}

/// Compiler invocation: compiler_path + "@manifest.json" + exit_code check
/// This avoids ARG_MAX entirely. Works for any compiler that supports response files.
pub async fn invoke_compiler(
    compiler_path: &str,
    manifest: &CompilerManifest,
) -> Result<CompilerResult> {
    let manifest_file = "/tmp/manifest.json";
    let response_file = manifest.write_to_file(manifest_file)?;

    let output = tokio::process::Command::new(compiler_path)
        .arg(&response_file)
        .output()
        .await?;

    if !output.status.success() {
        // Parse errors from manifest output_mapping
        return Err(CompilerError::BuildFailed(parse_errors(&output)));
    }

    Ok(CompilerResult { success: true })
}
```

**Why this specific shape:** L055 chain: Thousands of files exceed ARG_MAX (~128KB on Linux) → compiler invocation fails with "argument list too long" → can't increase ARG_MAX from userspace → **deepest root: passing entries via CLI args has a hard ceiling**. Fix: communicate via file manifest (response file) instead, no limits.

---

### Pattern 79: Intern GC

**What it solves:** Graph structures with frequently-added and removed nodes (entities, graph edges) bloat the intern table over time. Weak pointers enable periodic cleanup without TOCTOU races.

**Source:** Task 5a (GraphIndex)

**Pattern:**

```rust
use std::sync::{Arc, Weak, Mutex};
use std::collections::HashMap;
use std::any::TypeId;

/// Weak pointer intern table with periodic tombstone sweep
/// Benefits: zero-copy, pointer identity stable during lifetime of strong ref
/// Periodically remove expired entries (where strong count went to zero)

pub struct InternTable<T: Send + Sync> {
    /// Weak references to interned objects
    /// When all strong refs drop, Weak::upgrade() returns None
    entries: Mutex<HashMap<String, Weak<T>>>,
}

impl<T: Send + Sync + 'static> InternTable<T> {
    pub fn new() -> Self {
        Self {
            entries: Mutex::new(HashMap::new()),
        }
    }

    /// Intern or retrieve an object
    pub fn intern(&self, id: String, value: Arc<T>) -> Arc<T> {
        let mut entries = self.entries.lock().unwrap();

        // If already interned and strong refs exist, return existing Arc
        if let Some(weak) = entries.get(&id) {
            if let Some(arc) = weak.upgrade() {
                return arc;
            }
        }

        // Create weak reference and store
        let weak = Arc::downgrade(&value);
        entries.insert(id, weak);
        value
    }

    /// Periodic cleanup: remove entries where Weak::upgrade() returns None
    /// Safe to call while other threads hold strong refs (Weak::upgrade is atomic)
    pub fn sweep_tombstones(&self) {
        let mut entries = self.entries.lock().unwrap();

        // Retain only entries where strong refs still exist
        entries.retain(|_id, weak| weak.strong_count() > 0);
    }

    /// Explicit cleanup for a specific ID (used during entity deletion)
    pub fn remove(&self, id: &str) {
        self.entries.lock().unwrap().remove(id);
    }
}

/// Example: intern graph nodes during compilation
pub fn example_usage() {
    let table: InternTable<CompiledModule> = InternTable::new();

    // Intern modules as they're compiled
    let module1 = Arc::new(CompiledModule { name: "a".to_string() });
    table.intern("a".to_string(), module1.clone());

    let module2 = table.intern("a".to_string(), Arc::new(CompiledModule { name: "a".to_string() }));
    // module2 is the same Arc as module1 (interned)

    drop(module1);
    drop(module2);  // All strong refs gone

    // Periodic background task
    table.sweep_tombstones();  // Removes expired "a" entry from table
}
```

**Why this specific shape:** L055 chain: Intern table accumulates expired entries over time → memory bloat → must manually remove dead entries → requires two-phase deletion (mark → sweep) to avoid TOCTOU race → **deepest root: strong pointers in intern table prevent cleanup detection**. Fix: weak pointers allow automatic detection of expired entries via `strong_count() == 0`, which is atomic (no TOCTOU).

---

### Pattern 80: Index Snapshot Delta

**What it solves:** Index rebuild from scratch on daemon boot is slow (full log scan). Boot faster by loading snapshot + replaying deltas only.

**Source:** Task 5b/5c (CompilationIndex)

**Pattern:**

```rust
use std::fs;
use std::sync::Arc;
use parking_lot::Mutex;

/// Index snapshot + delta replay for fast boot
/// Cold boot (first run):
///   - Full log scan → build index → serialize snapshot + sequence_number
/// Warm boot (subsequent):
///   - Load snapshot → find sequence_number in log → replay deltas only
/// Result: O(delta) instead of O(total)

pub struct IndexWithSnapshot {
    /// The actual index (HashMap, BTreeMap, etc.)
    index: Arc<Mutex<CompiledIndex>>,

    /// Last sequence number persisted in snapshot
    snapshot_sequence: u64,

    /// Log entries since snapshot (ready to replay)
    log_path: String,
}

impl IndexWithSnapshot {
    /// Cold boot: full scan and save snapshot
    pub fn boot_cold(log_path: &str, snapshot_path: &str) -> Self {
        // Scan entire log
        let entries = read_all_log_entries(log_path);
        let last_seq = entries.iter().map(|e| e.sequence).max().unwrap_or(0);

        // Build index
        let mut index = CompiledIndex::new();
        for entry in &entries {
            index.apply_change(entry);
        }

        // Persist snapshot with sequence number
        let snapshot = IndexSnapshot {
            index: index.clone(),
            sequence: last_seq,
        };
        save_snapshot(snapshot_path, &snapshot).unwrap();

        Self {
            index: Arc::new(Mutex::new(index)),
            snapshot_sequence: last_seq,
            log_path: log_path.to_string(),
        }
    }

    /// Warm boot: load snapshot + replay deltas
    pub fn boot_warm(log_path: &str, snapshot_path: &str) -> Self {
        // Load snapshot
        let snapshot = load_snapshot(snapshot_path).unwrap();
        let last_persisted_seq = snapshot.sequence;

        // Find first delta entry
        let entries = read_all_log_entries(log_path);
        let delta_entries: Vec<_> = entries
            .into_iter()
            .filter(|e| e.sequence > last_persisted_seq)
            .collect();

        // Replay deltas only
        let mut index = snapshot.index;
        for entry in delta_entries {
            index.apply_change(&entry);
        }

        // Verify no gap (stale snapshot check)
        // If delta_entries.first().sequence != last_persisted_seq + 1, snapshot is stale
        if let Some(first_delta) = delta_entries.first() {
            assert_eq!(
                first_delta.sequence,
                last_persisted_seq + 1,
                "Snapshot sequence gap — snapshot is stale"
            );
        }

        Self {
            index: Arc::new(Mutex::new(index)),
            snapshot_sequence: last_persisted_seq,
            log_path: log_path.to_string(),
        }
    }

    /// Check whether to re-snapshot (e.g., every 1000 entries or 5 minutes)
    pub fn should_resnapshot(&self, current_seq: u64, resnapshot_interval: u64) -> bool {
        current_seq - self.snapshot_sequence > resnapshot_interval
    }
}

pub struct IndexSnapshot {
    index: CompiledIndex,
    sequence: u64,
}

// Helper stubs (implement according to your log format)
fn read_all_log_entries(log_path: &str) -> Vec<LogEntry> {
    unimplemented!()
}
fn save_snapshot(path: &str, snapshot: &IndexSnapshot) -> std::io::Result<()> {
    unimplemented!()
}
fn load_snapshot(path: &str) -> std::io::Result<IndexSnapshot> {
    unimplemented!()
}
```

**Why this specific shape:** L055 chain: Full index rebuild on every boot → linear scan of entire log → boot time = O(total_entries) → slow boot for large logs → **deepest root: boot repeats work (full scan) that was done at shutdown**. Fix: persist the computed index at shutdown, replay only new entries at boot. Stale snapshot detection (sequence gap check) prevents corrupted index from missed entries.

---

### Pattern 81: Enum Dissolution (Closed Variant to Open Registry)

**What it solves:** Any closed enum where variants represent things users could want different or extend. The enum forces code changes (new variant + new match arm + recompile) for every new variant. System complexity is O(variants) instead of O(1). This is the mechanical L090 transformation for enum types.

**Source:** Bridge Decomposition Plan §11 (ExecutionSubstrate), GPH Plan §E.15-E.17 (KernelPrimitive), slot-protocol-guide CSSOT section (slot types), GPH Plan §40 (slot discovery). Battle-tested across 4+ domains.

**Pattern:**

```rust
use std::collections::HashMap;
use std::sync::Arc;

// ─── BEFORE: Closed enum (L090 violation) ───
// pub enum ExecutionSubstrate {
//     OsProcess,   // Adding Quantum = new variant + new match arm + recompile
//     InProcess,
// }
// fn dispatch(substrate: ExecutionSubstrate, desc: &Descriptor) -> Result<Output> {
//     match substrate {
//         ExecutionSubstrate::OsProcess => run_os_process(desc),
//         ExecutionSubstrate::InProcess => run_in_process(desc),
//     }
// }

// ─── AFTER: Self-describing string + registry (L090 correct) ───

/// The descriptor carries the discriminant as DATA (string), not CODE (enum variant).
pub struct ExecutionDescriptor {
    /// "os_process", "in_process", "quantum", "fpga", anything.
    /// Resolved to a backend via BackendRegistry at runtime.
    pub substrate: String,

    /// Runtime name for InProcess substrates. None for OsProcess.
    pub runtime: Option<String>,

    pub binary: Vec<u8>,
    pub args: Vec<String>,
    pub env: HashMap<String, String>,
    pub timeout_ms: u64,
}

/// The trait that each backend implements — one per substrate type.
#[async_trait::async_trait]
pub trait ExecutionBackend: Send + Sync {
    async fn execute(&self, descriptor: &ExecutionDescriptor) -> Result<ExecutionResult, ExecutionError>;
}

/// The registry maps self-describing strings to backend implementations.
/// Adding a new substrate = one register() call. Zero code changes.
pub struct BackendRegistry {
    backends: HashMap<String, Arc<dyn ExecutionBackend>>,
}

impl BackendRegistry {
    pub fn new() -> Self {
        Self { backends: HashMap::new() }
    }

    pub fn register(&mut self, substrate: &str, backend: Arc<dyn ExecutionBackend>) {
        self.backends.insert(substrate.to_string(), backend);
    }

    pub fn get(&self, substrate: &str) -> Result<&Arc<dyn ExecutionBackend>, ExecutionError> {
        self.backends.get(substrate)
            .ok_or_else(|| ExecutionError::UnknownSubstrate(substrate.to_string()))
    }
}

/// The generic dispatch — zero match arms.
pub async fn execute(
    descriptor: ExecutionDescriptor,
    backends: &BackendRegistry,
) -> Result<ExecutionResult, ExecutionError> {
    let backend = backends.get(&descriptor.substrate)?;
    backend.execute(&descriptor).await
}

// ─── Composition root registers backends at startup ───
// fn build_registry() -> BackendRegistry {
//     let mut registry = BackendRegistry::new();
//     registry.register("os_process", Arc::new(OsProcessBackend::new(sandbox)));
//     registry.register("in_process", Arc::new(InProcessBackend::new(runtime_registry)));
//     // Users register more at runtime via product UI / WASM modules:
//     // registry.register("quantum", Arc::new(QuantumBackend::new(...)));
//     registry
// }
```

**The 5-step mechanical transformation:**

1. **Identify the closed enum** — any enum where variants represent things users could want different or extend
2. **Replace the enum with a String field** — the discriminant becomes self-describing data
3. **Create a trait** for the behavior the match arms were doing — `trait Backend { fn execute(&self, ...) -> Result<...> }`
4. **Create a registry** — `HashMap<String, Arc<dyn Backend>>` — maps strings to implementations
5. **Replace all match arms** with `registry.get(name).execute()` — zero enumeration

**Proven applications:**

| Domain | Closed Enum (Before) | Dissolved To (After) |
|---|---|---|
| Workflow primitives | `enum KernelPrimitive { Compute, Navigate, Reference, ... }` (8 variants) | Opaque string in Envelope payload + handler registry (GPH §E.15-E.17) |
| Slot types | Custom `EeafDataSlot`, `WorkflowSlot`, `WasmSlot` structs | `DispatchSlot::new(name, methods, engine_handle)` — string-keyed, SlotRegistry is HashMap |
| Execution substrates | `enum ExecutionSubstrate { OsProcess, InProcess }` | String field + BackendRegistry (Bridge Decomposition §11) |
| Compiler languages | Hardcoded compiler configs per language | 5 EEAF entity properties per language — adding language = 1 INSERT, 0 Rust (Pattern 75) |
| Slot discovery | Hardcoded `registry.register("X", XSlot::new())` per slot | `subscribe_slot_state()` reads Envelope state at `slot::*`, creates DispatchSlots from data (GPH §40) |

**When NOT to apply:** If the enum models Physics (mathematical truth, finite by definition), keep it. `Option<T>`, `Result<T, E>` — these are the only states. If the enum models Society (conventions, preferences, extensible by users), dissolve it.

**Relation to other patterns:** Pattern 39 (Registry-First Routing) checks the registry but falls back to match arms — Enum Dissolution ELIMINATES the match arms entirely. Pattern 73 (Type-Erased Capability Registry) uses `HashMap<TypeId, Arc<dyn Any>>` — type-erased version. Enum Dissolution uses `HashMap<String, Arc<dyn Trait>>` — typed but string-keyed. Pattern 75 (Self-Describing Compiler) is a specific application to compiler language support.

**Why this specific shape:** L055 chain: Adding a new variant requires code changes → dispatch uses match arms → each variant has a code path → discriminant is in code (enum variant), not in data (string) → **deepest root: the developer assumed they could enumerate all possible variants at design time. They can't. A quintillion users will invent variants the developer never imagined.** The fix is at level 3: move the discriminant from code to data. The rest dissolves. System complexity drops from O(variants) to O(1).

**Full prompt with detailed examples, tests, and edge cases:** `.ai-orchestra/prompts/enum-dissolution-pattern.md`

### Pattern 82: Boot-Resolve for Platform-Dependent Reference Data

**What it solves:** A pure leaf crate provides reference data (protected paths, config defaults, registry entries) as static strings. An I/O layer canonicalizes runtime inputs (paths, URLs, identifiers) before checking against the reference data. On platforms where the reference data itself is aliased (macOS `/etc` → `/private/etc`, NixOS `/nix/store/` remappings, bind mounts, overlayfs), the canonical input doesn't match the raw reference string. Hardcoding platform-specific entries (`/private/etc`) is an L029 temporary fix that breaks on every platform you didn't hardcode for.

**Source:** Bridge Decomposition Plan BD-02 (sandbox-policy leaf + sandbox I/O slot). Discovered when filesystem crate's `validate_storage_path()` canonicalized `/etc/passwd` to `/private/etc/passwd` on macOS, but the leaf's protected roots list only contained `/etc`.

**Pattern:**

```rust
// ─── LEAF (pure, zero I/O) ───
// crates/sandbox-policy/src/protected_roots.rs

/// Raw protected roots — platform-agnostic human-readable entries.
/// These are NOT directly used for matching. They are the INPUT
/// to the boot-resolve step.
pub fn default_protected_roots() -> &'static [&'static str] {
    &["/etc", "/usr", "/bin", "/sbin", "/lib", "/boot", "/dev",
      "/proc", "/sys", "/var", "/root"]
}

/// Pure string matching — BOTH sides must be canonical.
/// The leaf never calls canonicalize(). The caller provides
/// canonical_path AND canonical_roots.
pub fn is_protected(canonical_path: &Path, canonical_roots: &[PathBuf]) -> bool {
    let path_str = canonical_path.to_string_lossy();
    canonical_roots.iter().any(|root| {
        let root_str = root.to_string_lossy();
        path_str == *root_str || path_str.starts_with(&format!("{}/", root_str))
    })
}

// ─── I/O LAYER (boot time, runs ONCE) ───
// crates/filesystem/src/handler.rs or crates/sandbox/src/boot.rs

use sandbox_policy::protected_roots;

/// Resolve raw roots to canonical paths ONCE at process startup.
/// Handles macOS /etc→/private/etc, NixOS remappings, bind mounts,
/// overlayfs — any platform, any mount layout.
fn resolve_protected_roots() -> Vec<PathBuf> {
    protected_roots::default_protected_roots()
        .iter()
        .filter_map(|raw| {
            // canonicalize() is I/O — resolves symlinks via filesystem
            Path::new(raw).canonicalize().ok()
        })
        .collect()
}

// At handler construction (boot time):
let canonical_roots = resolve_protected_roots();  // ONCE

// At runtime (pure, fast):
if sandbox_policy::is_protected(&canonical_input_path, &canonical_roots) {
    return Err(access_denied());
}
```

**Why this specific shape:**

L055 chain:
1. Why does `/etc` fail on macOS? → `canonicalize()` resolves to `/private/etc`
2. Why doesn't `/private/etc` match the roots? → Roots list has raw `/etc`
3. Why add `/private/etc` to the list? → L029 violation — only works on macOS
4. Why does raw-vs-canonical comparison break? → Reference data contains aliases, not physical locations
5. **Deepest root:** Comparing canonical (I/O-resolved) values against non-canonical (raw) reference data. On ANY platform where reference data is aliased, this breaks.

L063 structural property: "Both sides of every comparison are canonical." This makes the entire category of platform-specific alias mismatches structurally impossible — there's nothing to hardcode because canonicalization handles all platforms.

**The anti-pattern (L029):** Adding platform-specific entries to the raw list:
```rust
// WRONG: L029 temporary fix — hardcoded macOS knowledge
&["/etc", "/usr", "/private/etc", "/private/var",  // macOS
  "/nix/store",                                      // NixOS
  // ... what about FreeBSD? Alpine? Void Linux? ChromeOS?
  // Every new platform = new hardcoded entry = O(platforms)
]
```

**Generality:** This pattern applies whenever:
1. A leaf crate provides reference data as static values
2. An I/O layer resolves runtime inputs to physical/canonical form
3. The reference data itself might be aliased on some platforms

Examples beyond path validation: DNS names vs resolved IPs, package names vs filesystem locations, config keys vs environment variable mappings.

**Relation to other patterns:** Pattern 5 (Config Extraction) puts tunables in one place — Boot-Resolve puts their CANONICAL forms in one place. Pattern 11 (KernelReducer) keeps I/O out of the reducer — Boot-Resolve keeps I/O out of the leaf's comparison function.

---

### Pattern 83: Shared-Buffer Boundary Elimination (io_uring for WASM)

**Problem:** Every WASM host function call incurs fixed overhead: serialize arguments → copy into/out of linear memory → deserialize results. Systems that make many small host function calls (per-byte, per-query, per-operation) pay this overhead N times. At 8-20% overhead per call, a handler making 100 calls per user request pays 800-2000% cumulative overhead.

**The wrong question:** "What granularity should the host function boundary operate at?" (per-byte, per-frame, per-message, per-batch). This is 10x thinking — optimizing within the boundary paradigm.

**The 1000x question:** "Does the data-transfer boundary need to exist at all?" WASM linear memory is a contiguous `mmap`'d region in the host process's address space. The host can read/write it directly via `Memory::data_mut()` (Wasmtime) or `Memory::view()` (Wasmer). The sandbox is a MEMORY FENCE, not a CALL BOUNDARY. Data doesn't need to "cross" — it can be placed directly.

**The pattern: shared-buffer + notification (not call + return):**

```
// BEFORE: Call-return pattern (8-20% overhead per call)
// Native → serialize → copy into WASM memory → WASM deserializes → processes
// WASM → serialize → copy to host → native deserializes

// AFTER: Shared-buffer pattern (near-zero overhead)
// 1. Pre-allocate input/output regions in WASM linear memory at init
// 2. Native writes directly into WASM input region (memcpy, no serialization)
// 3. Native sets notification flag (1 byte atomic write or minimal WASM call)
// 4. WASM processes input region in-place → writes to output region
// 5. WASM sets completion flag
// 6. Native reads directly from WASM output region
```

**The analogy:** `io_uring` (Linux, 2019) eliminated per-operation syscalls by sharing submission/completion ring buffers between user space and kernel space. Before: every `read()`/`write()` crossed the kernel boundary. After: user space writes I/O requests into shared memory, kernel processes them and writes completions into shared memory. Per-operation syscall disappeared. Throughput jumped 2-10x.

**The 10000x extension: command buffer pattern (GPU-style)**

The WASM module doesn't just process data — it writes I/O COMMANDS into a shared command buffer:

```rust
// WASM module's output command buffer (in linear memory)
struct CommandBuffer {
    commands: [Command; MAX_COMMANDS],
    count: u32,
}

enum Command {
    SqlQuery { sql_offset: u32, sql_len: u32, result_offset: u32 },
    SqlExec  { sql_offset: u32, sql_len: u32 },
    CasRead  { hash_offset: u32, result_offset: u32 },
    CasWrite { data_offset: u32, data_len: u32, hash_result_offset: u32 },
    ProcessSpawn { config_offset: u32, config_len: u32, result_offset: u32 },
    // ... extensible via self-describing discriminant
}
```

Native side reads the command buffer, executes ALL commands in a batch, writes results directly into the result offsets specified by the WASM module. One notification in, one notification out. The WASM module is driving native I/O via shared-memory commands — same as GPU command buffers (Vulkan, Metal, WebGPU) where the CPU writes rendering commands into shared memory and the GPU executes them without per-command API calls.

**Performance characteristics:**
- Data transfer overhead: memcpy only (same as native). Zero serialization.
- Per-operation overhead: zero (commands batched in shared memory).
- Notification overhead: ~microseconds (one minimal WASM call or atomic flag).
- Total overhead vs native: bounded by memcpy cost, which is the theoretical minimum.

**What exists today:**
- `Memory::data_mut()` in Wasmtime — direct host access to WASM linear memory ✅
- `io_uring` shared-ring pattern — production-proven on Linux ✅
- GPU command buffers (Vulkan/Metal/WebGPU) — production at massive scale ✅
- All three combined for WASM I/O — **nobody has built this** ❌

**Relation to other patterns:** Pattern 10 (Group Commit) batches writes to amortize durability cost — this pattern batches I/O commands to amortize boundary-crossing cost. Pattern 41 (Batch Broadcast) batches notifications — this pattern batches I/O operations. Pattern 77 (Bundle CAS Inline) embeds data inline to avoid extra lookups — this pattern embeds I/O results inline in shared memory to avoid extra copies.

**Open questions:**
1. Component Model compatibility — does the CM's canonical ABI allow direct memory access, or does it force lifting/lowering?
2. Multi-module memory isolation — two WASM modules need separate linear memories, so data flowing between modules still requires a copy (or a shared memory region they both map).
3. Error handling — malformed commands in the command buffer require validation on the native side (per-batch, not per-byte — acceptable).
4. Memory management — who grows buffers? Double-buffering (write to A while processing B) avoids contention.

---

## Ceiling You Haven't Hit Yet

- **Formal verification of state machine transitions:** TLA+ or Alloy model of your state machine enum → proves no deadlocks or unreachable states exist, catches edge cases no audit round would find.
- **Property-based testing with proptest:** Instead of hand-writing acceptance criteria, generate random inputs and verify invariants hold. Combines with Pattern 12 (data integrity) to prove validation catches ALL invalid inputs, not just the ones you thought of.
- **Compile-time capability proofs:** Use Rust's type system (phantom types, sealed traits) to prove at compile time that a function CANNOT be called without the required capability token — zero runtime checks needed.
- **Hardware-backed monotonic counters:** Replace SP3 software HWM with TPM monotonic counter — survives OS reinstall, not just clock rollback. Available on all modern x86 (TPM 2.0) and Apple Silicon (Secure Enclave counter).
- **Zero-knowledge proofs for credential verification:** Prove "I have a valid credential" without revealing the credential itself. Eliminates the credential-extraction attack surface entirely.
- **CRDT-based subscription state:** Replace server-authoritative routing cache with CRDTs that converge across daemon replicas. Eliminates single-point-of-failure for multi-daemon deployments while preserving the WriteSet broadcast primitive.
- **io_uring for commit log writes:** Replace `fsync` with Linux `io_uring` submission queue for the group commit pattern (Pattern 10). Eliminates syscall overhead entirely — the kernel batches submissions without context switches. 3-5x throughput improvement on NVMe.

---

## High-Performance Data Structures & Identity Patterns (84-91)

*Source: Performance Physics Floor plan (2026-04-03) — 12 research rounds, MACP convergence, 29 engine-wide findings.*

### Pattern 84: Two-Stage Lookup (Intern + Direct Array)

**L055 Deepest Root:** One data structure (hash table) doing two incompatible jobs: (a) map variable-length key → identity (once per unique key), (b) map identity → value (every operation). Every operation pays hash-table cost when job (b) only needs array indexing.

**The Fix:** Separate into two stages:
- **Stage 1 (Intern):** `HashMap<K, InternId>` — resolves variable-length key to compact InternId. Happens once per unique key (~8ns).
- **Stage 2 (Direct):** `PagedDirectArray<V>` — maps InternId to value via array index. Happens every operation (~1-3ns).

```rust
pub struct InternTable<K: Hash + Eq + Clone, V: Clone> {
    intern_map: HashMap<K, InternId>,
    storage: PagedDirectArray<V>,
    freelist: FifoFreelist,
}
```

**When to use:** Any system where variable-length keys (hashes, strings, UUIDs) are looked up repeatedly. The first lookup pays hash cost; all subsequent lookups are O(1) array access. The intern ID is internal — external callers always use the original key (gatekeeper pattern, Pattern 87).

**Industry precedent:** rustc symbol interning, Flecs ECS archetype indexing, ClickHouse FLAT dictionary. None combine all 5 properties (intern + paged array + FIFO freelist + gatekeeper + cross-platform).

---

### Pattern 85: Paged Direct Array

**L055 Deepest Root:** Flat arrays require pre-allocating full address space (2^32 slots = 16GB for 4-byte values). mmap overcommit works on Linux but fails on iOS/Android/WASM.

**The Fix:** Two-level array with demand-allocated pages.

```rust
const PAGE_SIZE: usize = 1024;  // Power of 2: id >> 10 = page, id & 1023 = offset

pub struct PagedDirectArray<V: Clone> {
    pages: Vec<Option<Vec<Option<V>>>>,
    len: usize,
}

impl<V: Clone> PagedDirectArray<V> {
    pub fn get(&self, id: u32) -> Option<&V> {
        let page = (id as usize) >> 10;
        let offset = (id as usize) & 1023;
        self.pages.get(page)?.as_ref()?.get(offset)?.as_ref()
    }
    // insert: allocate page on demand if missing
    // remove: set slot to None, O(1)
}
```

**Properties:** O(1) insert/get/remove. Sparse — only touched pages allocated. 1024 entries/page fits L2 cache. Works everywhere (pure Rust, no OS features). Page size is a tunable default (1024 matches Flecs/EnTT).

---

### Pattern 86: FIFO Freelist with Minimum Depth

**L055 Deepest Root:** LIFO freelist reuses most-recently-deleted ID immediately → generation counter wraps fastest. FIFO maximizes time between reuse.

```rust
pub struct FifoFreelist {
    recycled: VecDeque<u32>,
    next_id: u32,          // u32: matches the domain (paged array is u32-indexed, InternId.index is u32)
    fresh_exhausted: bool,  // true after minting u32::MAX — full domain usable, no sentinel
    min_depth: usize,      // Don't recycle until queue has this many IDs
}

impl FifoFreelist {
    pub fn allocate(&mut self) -> Result<u32, AllocError> {
        if !self.recycled.is_empty()
            && (self.recycled.len() >= self.min_depth || self.fresh_exhausted)
        {
            // Pop from freelist if: (a) queue depth exceeds min_depth, OR
            // (b) fresh IDs exhausted — min_depth is a luxury, exhaustion is physics
            Ok(self.recycled.pop_front().unwrap())
        } else if !self.fresh_exhausted {
            let id = self.next_id;
            if self.next_id == u32::MAX {
                self.fresh_exhausted = true;  // last fresh ID — can't increment
            } else {
                self.next_id += 1;  // physically impossible to overflow (checked above)
            }
            Ok(id)
        } else {
            Err(AllocError::Exhausted)  // freelist empty AND all fresh IDs minted
        }
    }
    pub fn deallocate(&mut self, id: u32) {
        self.recycled.push_back(id);
    }
}
```

**Min depth = 1024:** Ensures 1024 other deletions happen before any ID is reused. Combined with gatekeeper pattern (Pattern 87), eliminates the need for generation counters **at the external boundary** — external callers use FactAddress (content hash), never InternId. **Internal systems** (cursor dirty set, subscriber tracking) that cache InternId within a dispatch tick still require the u32 generation field on InternId; see Pattern 87.

---

### Pattern 87: Gatekeeper Pattern (Compile-Time ID Scope)

**L055 Deepest Root:** Generation counters exist because external code might hold a stale entity ID. If the ID never escapes the module boundary, no external code can hold it → no aliasing → no external generation counter needed. However, **internal systems** (cursor dirty set, subscriber tracking) that cache InternId within a dispatch tick still require a generation field to detect stale internal references after slot recycling.

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct InternId {
    pub index: u32,       // Slot index in PagedDirectArray
    pub generation: u32,  // Detects stale internal references after slot recycling
}
// Newtype struct: can't accidentally use as array index or FactAddress

// External API always uses content-addressed identity:
pub fn read(&self, address: FactAddress) -> Option<&V>;
// Internal: InternId resolves to value, never crosses module boundary
```

**Two-layer safety:**
1. **External boundary (gatekeeper):** InternId never escapes the module. External callers use FactAddress (content hash). Compile-time enforcement via Pattern 15 (Trust Tier via Type System) — bare `u32` can leak; `InternId` is a type error outside the module.
2. **Internal boundary (generation):** Internal systems that cache InternId across operations check `stored_generation == id.generation` before access. Mismatch → return `None` (slot was recycled). Applies to `lookup_by_id`, `update_by_id`, `remove_by_id`.

**The FIFO min-depth (Pattern 86) is defense-in-depth** — maximizes time between reuse, reducing generation counter wrap risk. The generation counter handles the remaining cases where internal caching occurs within a dispatch tick.

---

### Pattern 88: PassthroughHasher for Pre-Hashed Keys

**L055 Deepest Root:** SipHash designed for DoS resistance on untrusted input. Keys that are already cryptographic hashes (Blake3, SHA-256) have perfect distribution — SipHash adds ~10ns of pure waste per lookup.

```rust
use std::hash::{Hasher, BuildHasherDefault};

struct PassthroughHasher(u64);

impl Hasher for PassthroughHasher {
    fn write(&mut self, bytes: &[u8]) {
        if bytes.len() >= 8 {
            self.0 = u64::from_le_bytes(bytes[..8].try_into().unwrap());
        }
    }
    fn finish(&self) -> u64 { self.0 }
}

type PassthroughBuildHasher = BuildHasherDefault<PassthroughHasher>;
// Usage: HashMap<FactAddress, V, PassthroughBuildHasher>
//        HashSet<Hash, PassthroughBuildHasher>
```

**L063 category:** "SipHash on pre-hashed keys." One struct eliminates every instance in the codebase (~5-7x speedup per lookup).

---

### Pattern 89: Fixed-Size Digest with Size Tracking (Copy Multihash)

**L055 Deepest Root:** `Vec<u8>` digest requires heap allocation on every clone. Hot path clones key on every insert → malloc per operation.

```rust
#[derive(Clone, Copy, PartialEq, Eq, Hash)]
pub struct Multihash {
    pub code: u64,           // IETF multicodec algorithm code
    pub size: u8,            // Actual digest length (0-64)
    pub digest: [u8; 64],    // Fixed array, Copy semantics
}
// Unused bytes [size..64] are zero. Hash/Eq operate on [0..size] only.
// Wire format unchanged — only in-memory representation changes.
```

**Why 64 bytes?** MACP convergence (9 agents, 4 models): all production hash algorithms produce ≤64 bytes (SHA-512 = 64, BLAKE3-512 = 64, NIST post-quantum < 64). 64 bytes is the physics ceiling.

---

### Pattern 90: Path-Copy Structural Sharing for Arc Trees

**L055 Deepest Root:** `map_tree()` wraps every node in new Arc on every structural operation. For N nodes with 1 change, creates N-1 unnecessary Arc allocations.

```rust
fn map_tree(
    node: &Arc<SceneNode>,
    f: &impl Fn(&SceneNode) -> Option<SceneNode>,
) -> Arc<SceneNode> {
    let mapped = f(node);
    let new_children: Vec<Arc<SceneNode>> = node.children.iter()
        .map(|c| map_tree(c, f))
        .collect();
    
    // KEY: if nothing changed, return SAME Arc (zero allocation)
    if mapped.is_none()
        && new_children.iter().zip(node.children.iter())
            .all(|(a, b)| Arc::ptr_eq(a, b))
    {
        return Arc::clone(node);  // O(1) atomic refcount
    }
    
    Arc::new(SceneNode {
        children: new_children,
        ..mapped.unwrap_or_else(|| (**node).clone())
    })
}
```

**Result:** O(depth) allocations instead of O(n). 100-node tree with 1 change: ~5 Arcs instead of 99.

---

### Pattern 91: Incremental Subtree Recomputation

**L055 Deepest Root:** Derived state (world transforms, layout frames) rebuilt from scratch on any change. O(total_nodes) when only O(changed_nodes + descendants) needed.

```rust
// Before: O(n) full rebuild
if delta.layout_changed {
    self.world_transforms = compute_world_transforms(tree, frames);
}

// After: O(changed_path) incremental
if delta.layout_changed {
    for changed_id in &delta.changed_layout_ids {
        recompute_transform_subtree(
            &mut self.world_transforms, tree, frames, changed_id
        );
    }
}
```

**Generalization:** Any derived state that depends on a tree structure can use this pattern. The dirty set (which nodes changed) flows from the mutation operation. Each recomputation walks only the subtree rooted at the changed node. Applies to: world transforms, accessibility trees, focus order, semantic trees, layout frames.

**Relation to P2 (Incremental Derived State):** This IS P2 applied to tree-structured derived data. P2 says "maintain incrementally from dirty flags." This pattern shows the exact code shape for tree-structured incremental maintenance.

---

### Pattern 92: Lease-Owned Publication

**L055 Deepest Root:** The writer kept paying reserve/commit/footer/flush ceremony for every micro-batch even after the data path itself was cheap. The residual cost was publication ownership, not byte movement.

```rust
// Before: every tiny batch pays publication ceremony.
for batch in batches {
    let (slice, start) = log.reserve_space(batch_bytes).unwrap();
    write_batch_into(slice, batch);
    let end = start + batch_bytes as u64;
    log.commit_reserved(end);
    log.flush_payload_only(end).unwrap();
}

// After: reserve one lease, advance a local cursor, publish once.
let lease_bytes = batch_bytes as u64 * batch_count;
let (lease, lease_start) = log.reserve_space(lease_bytes).unwrap();
let mut cursor = 0usize;

for batch in batches {
    let region = &mut lease[cursor..cursor + batch_bytes];
    write_batch_into(region, batch);
    cursor += batch_bytes;
}

let lease_end = lease_start + lease_bytes;
log.commit_reserved(lease_end);
log.flush_payload_only(lease_end).unwrap();
```

**L063 category:** "Per-micro-batch publication ceremony." One lease-local cursor deletes the whole category.

**When to use:** append-only or batch-owned streams where the logical publication unit can be wider than one tiny write.

---

### Pattern 93: Register-Fused Hot Loop

**L055 Deepest Root:** The pipeline was rereading data it had just materialized, paying a second memory pass only to compute proof math or transform the same bytes.

```rust
// Before: write, then reread the slice to hash/fold it.
for i in 0..count {
    dst[i].new_offset = src[i];
}
checksum.update(as_bytes(&dst[..count]));

// After: keep the values in registers, write once, fold from the same locals.
for lane in (0..count).step_by(8) {
    let n0 = src[lane + 0];
    let n1 = src[lane + 1];
    let n2 = src[lane + 2];
    let n3 = src[lane + 3];
    let n4 = src[lane + 4];
    let n5 = src[lane + 5];
    let n6 = src[lane + 6];
    let n7 = src[lane + 7];

    dst[lane + 0].new_offset = n0;
    dst[lane + 1].new_offset = n1;
    dst[lane + 2].new_offset = n2;
    dst[lane + 3].new_offset = n3;
    dst[lane + 4].new_offset = n4;
    dst[lane + 5].new_offset = n5;
    dst[lane + 6].new_offset = n6;
    dst[lane + 7].new_offset = n7;

    acc0 = acc0.wrapping_add(n0.rotate_left(7));
    acc1 = acc1.wrapping_add(n1.rotate_left(7));
    acc2 = acc2.wrapping_add(n2.rotate_left(7));
    acc3 = acc3.wrapping_add(n3.rotate_left(7));
    acc4 = acc4.wrapping_add(n4.rotate_left(7));
    acc5 = acc5.wrapping_add(n5.rotate_left(7));
    acc6 = acc6.wrapping_add(n6.rotate_left(7));
    acc7 = acc7.wrapping_add(n7.rotate_left(7));
}
```

**L063 category:** "Write then reread." One fused loop deletes the second-pass category everywhere it appears.

**When to use:** hot append/read/projection paths where the same values are immediately consumed again for folding, hashing, or trivial transforms.

---

### Pattern 94: Independent TLAB Paging

**L055 Deepest Root:** Even after fixing worker lifecycle, one giant contiguous shared lease still couples workers through adjacent physical layout. Each worker needs its own physically isolated region.

```rust
const PAGE_SIZE: usize = 4096;
let per_thread_bytes = frame_bytes * iters as usize;
let reserve_bytes = per_thread_bytes + PAGE_SIZE;

for thread_idx in 0..thread_count {
    let (lease, _start) = log.reserve_space(reserve_bytes as u64).unwrap();
    let base = lease.as_mut_ptr() as usize;
    let aligned = (base + PAGE_SIZE - 1) & !(PAGE_SIZE - 1);
    let offset = aligned - base;
    let region = &mut lease[offset..offset + per_thread_bytes];

    for page in region.chunks_mut(PAGE_SIZE) {
        unsafe { std::ptr::write_volatile(&mut page[0], 0); }
    }

    region_ptrs[thread_idx].store(region.as_mut_ptr(), Ordering::Release);
    region_lens[thread_idx].store(region.len(), Ordering::Release);
}
```

**L063 category:** "Shared contiguous worker lease." One reservation per worker deletes adjacency-induced interference across the whole scaling family.

**When to use:** multi-threaded hot paths where each worker owns a thread-local append region and you want scaling to reflect the real worker topology instead of shared-region artifacts.

---

### Pattern 95: Persistent Worker Harness

**L055 Deepest Root:** The benchmark was measuring worker creation and teardown instead of the actual hot path. Spawn/join overhead contaminated every conclusion about scaling.

```rust
// Before: thread lifecycle inside the measured path.
b.iter_custom(|iters| {
    let start = Instant::now();
    std::thread::scope(|scope| {
        for task in tasks_for(iters) {
            scope.spawn(move || run_task(task));
        }
    });
    start.elapsed()
});

// After: workers live outside the timed region and only consume descriptors.
let mut workers = spawn_workers_once();
b.iter_custom(|iters| {
    publish_work_descriptors(iters);
    let start = Instant::now();
    wake_workers();
    wait_for_completion();
    start.elapsed()
});
shutdown_workers(&mut workers);
```

**L063 category:** "Thread lifecycle contamination." One persistent-worker design deletes the whole category from every scaling benchmark.

---

### Pattern 96: Blocking Completion, Not Busy-Spin Coordination

**L055 Deepest Root:** A coordinator thread that only waits is not real work. If it stays runnable, it steals a core and creates fake cliffs at the machine boundary.

```rust
// Before: coordinator and idle workers burn cores doing no work.
while done_count.load(Ordering::Acquire) != thread_count {
    std::hint::spin_loop();
}

// After: workers and coordinator block when idle.
let control = Arc::new((Mutex::new(State::default()), Condvar::new()));

// Worker:
while state.epoch == seen_epoch && !state.stop {
    state = cv.wait(state).unwrap();
}

// Coordinator:
while state.completed_epoch != target_epoch {
    state = cv.wait(state).unwrap();
}
```

**L063 category:** "Non-productive runnable threads." Blocking deletes fake core pressure structurally.

---

### Pattern 97: Harness Decontamination Before Architectural Conclusions

**L055 Deepest Root:** It is easy to diagnose the system when the benchmark is actually measuring scaffolding. That creates false architectural stories.

```rust
// Rule:
// 1. Identify all work inside the timed region.
// 2. Move setup/lifecycle/page faults out if they are not part of the primitive.
// 3. Re-measure.
// 4. Only then explain the architecture.
```

**Example contamination classes:**
- worker spawn/join
- page faults / first-touch faults
- benchmark fixture rebuilds
- setup serialization
- one-off allocation that the real steady-state path does not pay

**L063 category:** "Explaining contaminated measurements." One protocol fixes every instance.

---

### Pattern 98: Contract-Family Scoreboard Separation

**L055 Deepest Root:** Different benchmark families can produce spectacular numbers by moving work out of the measured path. Mixing them corrupts the truth.

```text
SAME-CONTRACT FAMILY:
- engine performs write
- engine performs proof/publication

CONTRACT-CHANGING FAMILY:
- bytes are pre-placed elsewhere
- engine only verifies/publishes

Rule:
- maintain separate scoreboards
- never let one family replace the other
```

**L063 category:** "Benchmark category laundering." One scoreboard rule prevents every future mixing mistake.

---

### Pattern 99: Baseline Freeze Before Validation

**L055 Deepest Root:** Once DST, buggify, or recovery work starts changing code, regressions become impossible to prove unless the pre-validation scoreboard is locked first.

```text
Before validation phase:
1. Freeze write baselines
2. Freeze read baselines
3. Freeze representative hot-op baselines
4. Record them in SSOT benchmark ledger + plan + torture log

After each validation-driven code change:
- compare against frozen baseline
- classify as improved / regressed / flat
```

**L063 category:** "Unprovable regressions." One baseline-freeze ritual makes the whole validation phase auditable.

---

### Pattern 100: Logical-Equivalent Scale Validation

**L055 Deepest Root:** On one machine, physical capacity may make a real `100TB` persisted run impossible. Faking that with sparse files or arithmetic extrapolation is dishonest.

```text
When physical scale is impossible locally:
1. State the physical limit explicitly
2. Define a logical-equivalent target:
   - same event count
   - same rollover cadence
   - same publication/commit/recovery boundaries
3. Stress those boundaries honestly
4. Keep physical-capacity claims capped to what the machine can really hold
```

**L063 category:** "Fake large-scale validation claims." One protocol preserves honesty for every beyond-local-capacity test.

---

### Pattern 101: Topology Sweep To Find Real Cliffs

**L055 Deepest Root:** Testing just `1`, `8`, and `16` threads and then telling a story about scaling is guesswork. The real cliffs live at topology boundaries and oversubscription horizons.

```text
Sweep:
- 1
- meaningful topology points (e.g. 6, 8, 12, 16, 18)
- oversubscription points (32, 64, 96, 128)

For each point:
- same harness
- same contract
- same steady-state rules
```

**L063 category:** "Topology-blind scaling claims." One sweep protocol makes real cliffs visible instead of guessed.

---

### Pattern 102: Maintained Surface + Tiny Signal

**L055 Deepest Root:** The system kept treating a hot targeted consumer like a fresh query or one-item event sink, so every update paid scan/rebuild/wrapper/wakeup tax even though the consumer wanted the same derived view shape over and over.

```rust
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};

use parking_lot::RwLock;
use tokio::sync::Notify;

/// Pattern: authoritative maintained projection + tiny signal.
/// Configure:
/// - `Row` to the hot derived row type for your domain
/// - `ProjectionKey` to the exact subscription/group/cohort identity
/// - `wake_reason` policy to your batching rules
pub struct ProjectionSurface<Row> {
    rows: RwLock<Arc<[Row]>>,
    cursor: AtomicU64,
    doorbell: Notify,
}

pub struct ProjectionSnapshot<Row> {
    pub cursor: u64,
    pub rows: Arc<[Row]>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WakeReason {
    IdleToNonEmpty,
    BatchBoundary,
}

pub struct ProjectionSignal {
    pub cursor: u64,
    pub wake_reason: WakeReason,
}

impl<Row> ProjectionSurface<Row> {
    pub fn new(initial_rows: Arc<[Row]>) -> Self {
        Self {
            rows: RwLock::new(initial_rows),
            cursor: AtomicU64::new(0),
            doorbell: Notify::new(),
        }
    }

    pub fn snapshot(&self) -> ProjectionSnapshot<Row> {
        ProjectionSnapshot {
            cursor: self.cursor.load(Ordering::Acquire),
            rows: Arc::clone(&self.rows.read()),
        }
    }

    pub fn replace_rows(
        &self,
        next_rows: Arc<[Row]>,
        wake_reason: WakeReason,
    ) -> ProjectionSignal {
        *self.rows.write() = next_rows;
        let cursor = self.cursor.fetch_add(1, Ordering::AcqRel) + 1;
        self.doorbell.notify_one();
        ProjectionSignal {
            cursor,
            wake_reason,
        }
    }

    pub async fn wait_for_change(&self, seen_cursor: u64) -> ProjectionSnapshot<Row> {
        loop {
            let notified = self.doorbell.notified();
            let snapshot = self.snapshot();
            if snapshot.cursor > seen_cursor {
                return snapshot;
            }
            notified.await;
        }
    }
}
```

**The rule:**
- keep canonical truth singular
- keep the hot derived view as a maintained projection surface
- advance a tiny signal:
  - cursor
  - generation
  - ready / doorbell
- let consumers read the maintained projection directly
- amortize wakeups:
  - idle → non-empty
  - batch boundary
  - range drain
  - never one expensive notification per item when the maintained projection already exists

**What this deletes structurally:**
- rescanning broad live state for a targeted consumer
- rebuilding generic one-item wrappers around already-known bytes
- repeating address/hash metadata on every hot update
- waking the consumer once per item instead of once per cursor advance

**Boundary honesty (NON-NEGOTIABLE):**
- same-memory/shared-memory boundary:
  - zero-copy slices
  - offsets
  - shared buffers
  - maintained projections
  are valid
- real transport boundary:
  - WebSocket
  - TLS
  - network
  - remote browser hydration
  still moves bytes

Do **not** claim that raw `(ptr, len)` or shared-memory patterns magically cross a real transport boundary. The correct 1000x move is:
- collapse the engine-side publication lane to maintained surface + tiny signal
- keep browser/network byte movement as a separate measured physics family

**Examples of the pattern family:**
- maintained snapshot replacing repeated export rebuilds
- shared-buffer bytes plus one ready signal
- exact-subscription projection keyed by group/cohort/ordinal view

**L063 category:** "per-update rebuild + wrapper + wakeup tax on a repeated hot consumer." One maintained-surface primitive deletes the whole category.

**When to use:** targeted subscriptions, exact hot reads, repeatedly hydrated local views, and any lane where the consumer keeps asking for the same derived shape and the system is still rebuilding or re-notifying it item by item.

---

### Pattern 103: Sibling Consumption Modes Over One Exact Surface

**L055 Deepest Root:** The system kept forcing every subscriber through one materialized browser/app pipeline even when some consumers already knew how to apply exact bytes directly. That turned a generic convenience path into a mandatory tax.

```ts
type Address = string;

type ExactSurface = {
  subscribeAddressBytes(address: Address, onBytes: (payload: Uint8Array) => void): () => void;
  subscribeAddressBytesSet(
    entries: readonly {
      address: Address;
      onBytes: (payload: Uint8Array) => void;
    }[],
  ): () => void;
};

type MaterializedSurface = {
  useArchitect<T>(address: Address, readValue: (raw: Uint8Array) => T): {
    data: T | null;
    loading: boolean;
    error: Error | null;
  };
};
```

**The rule:**
- own one canonical exact-address subscription surface
- layer sibling consumption modes above it:
  - materialized consumption for generic declarative readers
  - direct exact consumption for consumers that already own apply logic
- keep the direct lane sink-agnostic:
  - bytes in
  - consumer-owned apply
  - no React/store/render requirement
  - no terminal-only / canvas-only / DOM-only special family

**What this deletes structurally:**
- mandatory materialization tax on every subscriber
- fake "one-size-fits-all" browser state pipelines
- sink-specific fast-path families like:
  - `useFastTerminal(...)`
  - `useCanvasBytes(...)`
  - `useDomBinder(...)`
- duplicated subscription plumbing per consumer type

**Boundary honesty (NON-NEGOTIABLE):**
- "UI" is Society vocabulary
- "materialized consumption" versus "direct exact consumption" is the Physics split
- direct exact consumers can be:
  - terminals
  - canvas / WebGL
  - editors
  - audio
  - workers
  - local bridges
  - any imperative sink

**Examples of the pattern family:**
- `useArchitect(address, readValue)` as the materialized declarative sibling
- `subscribeAddressBytes(address, onBytes)` as the direct exact sibling
- `subscribeAddressBytesSet(...)` when one direct consumer owns a multi-address exact cohort
- `createJsonValueReader(...)` versus `createByteViewDeserializer(...)` as sibling decode shapes layered over the same exact bytes

**L063 category:** "forcing every consumer through the same materialization machinery." One exact surface plus sibling consumption modes deletes the whole category.

**When to use:** any time one system has both:
- generic declarative consumers that want values
- hot or imperative consumers that already know how to apply bytes directly

---

### Pattern 104: Canonical Raw Authority + Reader-Keyed Materialization

**L055 Deepest Root:** Even after splitting direct exact consumption from materialized consumption, the generic materialized lane can still duplicate work if every consumer builds its own store and reparses the same bytes independently. The deepest fix is to separate:
- one raw authority keyed by the source identity
- one materialized authority keyed by `(source identity, reader identity)`

```ts
type Address = string;

type AddressBytesSnapshot = {
  raw: Uint8Array | null;
  loading: boolean;
  error: Error | null;
  revision: number;
};

type AddressValueSnapshot<T> = {
  data: T | null;
  loading: boolean;
  error: Error | null;
};

type AddressBytesAuthority = {
  retainAddressBytesStore(address: Address): () => void;
  subscribeAddressBytesStore(address: Address, listener: () => void): () => void;
  getAddressBytesStoreSnapshot(address: Address): AddressBytesSnapshot;
};

type AddressValueAuthority = {
  retainAddressValueStore<T>(
    address: Address,
    readValue?: (raw: Uint8Array) => T,
  ): () => void;
  subscribeAddressValueStore<T>(
    address: Address,
    readValue: ((raw: Uint8Array) => T) | undefined,
    listener: () => void,
  ): () => void;
  getAddressValueStoreSnapshot<T>(
    address: Address,
    readValue?: (raw: Uint8Array) => T,
  ): AddressValueSnapshot<T>;
};
```

**The rule:**
- raw bytes authority key:
  - source identity only
- materialized authority key:
  - `(source identity, reader identity)`
- same source + same reader shares:
  - transport attach
  - raw bytes authority
  - materialization work
- same source + different reader shares only:
  - raw bytes authority

**What this deletes structurally:**
- duplicate `JSON.parse()` / decode work for same-address same-reader consumers
- duplicate snapshot stores for one semantic materialized subscription
- address-only materialized stores that let one reader clobber another reader's decoded shape

**What this preserves:**
- direct exact consumers can still bypass the materialized lane entirely
- different reader families can coexist over the same raw authority without corrupting each other

**Measured example from one real implementation:**
- old duplicated same-reader double-subscriber materialized lane:
  - `1029.99 ns`
- new shared same-reader double-subscriber materialized lane:
  - `600.61 ns`
- single-subscriber shared materialization floor in the same run:
  - `597.07 ns`

That means the duplicate materialization tax was structurally deleted: the double-subscriber lane collapsed to within `3.54 ns` of the single-subscriber floor.

**L063 category:** "duplicated materialization work above one exact source." One raw authority plus reader-keyed materialized authority deletes the whole category.

**When to use:** addressed feeds, keyed documents, exact projection rows, or any subscription system where:
- many consumers read one source
- some consumers share the same decoding logic
- other consumers need different decoded shapes over the same raw authority

---

## Reference Files

| Topic | File |
|-------|------|
| 1000x rules (auto-loaded) | `.ai-orchestra/rules/` (all files) |
| Security protocol (full) | `.ai-orchestra/rules/1000x-security-protocol.md` |
| Performance architecture | `.ai-orchestra/rules/1000x-performance.md` |
| Physics vs Society | `.ai-orchestra/rules/1000x-physics-vs-society.md` |
| SDK Protocol plan (32 rounds) | `.ai-orchestra/projects/architect/plans/2026-02-24-universal-sdk-protocol-daemon-architecture.md` |
| Reactive Daemon plan (21 rounds) | `.ai-orchestra/projects/architect/plans/2026-02-25-reactive-daemon-writeset-architecture.md` |
| Server-Side Kernel plan (19 rounds) | `.ai-orchestra/projects/architect/plans/2026-02-27-server-side-kernel-host-architecture.md` |
| Vault plan (8+ rounds) | `.ai-orchestra/projects/architect/plans/2026-02-28-credentials-vault-production-hardening.md` |
| SDK Infrastructure Resilience plan | `.ai-orchestra/projects/architect/plans/2026-02-28-sdk-first-infrastructure-resilience.md` |
| Workflow Engine Durability plan | `.ai-orchestra/projects/architect/plans/2026-02-28-workflow-engine-durability.md` |
| Constraint protocol | `.ai-orchestra/rules/1000x-constraint-protocol.md` |
| Audit protocol | `.ai-orchestra/rules/1000x-audit-protocol.md` |
| Zero-IQ-proof template | `.ai-orchestra/templates/zero-iq-proof-doc.md` |
