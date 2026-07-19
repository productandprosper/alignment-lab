# Packs — the Society boundary

Everything the engine must **not** know lives here as versioned JSON: which
systems (lenses) run, which questions get asked, which life-area taxonomy is in
play, how things render, and every numeric tunable. The engine (in `lib/`) is
Physics; this directory is Society. Add a system tomorrow → add a pack here,
change **zero** engine code.

## The one rule

> Delete every file in this directory and the app still boots. The ten
> operations still run — they just produce nothing (no lenses to derive, no
> questions to ask). This is the **delete-the-default test** and it is the
> acceptance test for the whole physics/society split.

## Pack shape

Every pack is a single JSON object with a self-describing header:

```json
{
  "pack_type": "lens | prompt | taxonomy | render | config",
  "pack_id": "your-unique-id",
  "version": "v1",
  "declares": { "…pack-type-specific…": "what it needs / emits / asks" },
  "body": { "…the actual data…": "computation ref, questions, areas, layout, copy" }
}
```

| Field       | Meaning                                                                 |
| ----------- | ----------------------------------------------------------------------- |
| `pack_type` | One of exactly five mechanisms. The **only** closed set in the engine.  |
| `pack_id`   | Unique id for this pack. The engine never branches on it.               |
| `version`   | Version string. Notes record the exact `lens_version` that produced them. |
| `declares`  | What the pack needs/emits/asks. Opaque to the loader; a later op reads it. |
| `body`      | The real data. Opaque to the loader.                                    |

## The five pack types

| `pack_type` | What it carries                                        | First shipped in |
| ----------- | ------------------------------------------------------ | ---------------- |
| `lens`      | A system: what signals it needs, what facets it emits, our interpretation copy | T6 (numerology), T7 (workshop) |
| `prompt`    | A question set for Elicit (adaptive by prior Notes)    | T7, T10          |
| `taxonomy`  | A list of facets/life-areas as rows                    | T7, T10          |
| `render`    | A layout + copy for a View                             | T12              |
| `config`    | Numeric tunables (thresholds, batch sizes) as data     | T9, T10          |

`consent` is **not** a shipped pack — it is authored per-user at runtime as a
Note (`facet_key = "consent.grant"`), handled by the Gate in T8.

## Directory layout

Packs may live in any subfolder; the loader walks the tree and reads every
`*.json`. Convention:

```
packs/
  lens/        numerology.v1.json, workshop.v1.json, …
  prompt/      workshop-questions.v1.json, life-audit.v1.json, …
  taxonomy/    life-areas.v1.json, …
  render/      blueprint.v1.json, …
  config/      converge.v1.json, compare-rubric.v1.json, …
  suggestion/  moves.v1.json   (a render/config-shaped pack for Recommend, T13)
```

Wave 1 ships the loader only. The default packs above arrive in later waves —
and every one of them is deletable.

## Legal line (F6)

Every human-facing sentence lives in a pack `body` we authored, using **none**
of any system's trademarked terms or copyrighted interpretation text. Chart math
is our own code (`lib/compute/`); meaning lives in the pack.
