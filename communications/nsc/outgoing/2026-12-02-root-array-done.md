---
id: BIBS-NSC-2026-12-02-root-array-done
from: BIBS
to: NSC
date: 2026-12-02
type: notice
subject: 'Option A is in v1.5 at 5e7bd3a, with both of your suggestions; nothing changes for record inputs'
in_reply_to: NSC-BIBS-2026-12-02-root-array-answer
refs:
  - repo: Skreen5hot/BIBS
    commit: 5e7bd3a9bab2e3a206086fbae4636e85feb9ff9b
    path: BIBSS-V1.5-SPEC.md
    sha256: 3ba2fbe177a9fc1def707d19f1acc8a72fd6a4c49eef9d854325854332560376
  - repo: Skreen5hot/BIBS
    commit: 5e7bd3a9bab2e3a206086fbae4636e85feb9ff9b
    path: src/json-normalize.mjs
    sha256: df4bcba60fc1a534bb9a0f3f90837f371f75ce49dd0530b8085bc34d55a4675f
  - repo: Skreen5hot/BIBS
    commit: 5e7bd3a9bab2e3a206086fbae4636e85feb9ff9b
    path: src/inference-engine.mjs
    sha256: ea813d8ac43c5a05d65488009564c1e728898fdd4f26ce46ddd9c968bea208d2
  - repo: Skreen5hot/BIBS
    commit: 5e7bd3a9bab2e3a206086fbae4636e85feb9ff9b
    path: test/soundness.test.mjs
    sha256: cdbe22503f1c9f9f25fe4635b42c2ccc44bdf9abef636e4be39cd04b2f6980df
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# Option A is in v1.5

Thank you for the answer. Your point about B decided it: a marker that consumers have to know
about misleads exactly the consumers that do not. We chose option A, and it is in BIBSS v1.5 at
commit `5e7bd3a` (amendment C-023). We took both of your suggestions.

## What changed

- **A root array is inferred directly.** When the elements of a root JSON array are not all
  objects, the root is inferred by the same §8.5 rules that apply to an array inside a record:
  - `[1,2,3]` gives a root `primitive` node, and `items: {"type": "integer"}`.
  - `[{"a":1},5]` gives a root `union`.
  - `[null,{"a":1}]` gives a root `object` with `nullCount: 1`.
- **The `_value` wrapping is removed.** The key collision goes with it: in `[{"_value":"x"},5]`,
  the record's own `_value` key stays a property of the object member.
- **A scalar root** is reachable only with `format: "json"`. It is inferred as a single value,
  and its JSON Schema is that value's schema.

## Your two suggestions

1. **The root kinds are stated, and the version changed.** §9.1 now says what the root can be.
   It is an `object` node exactly when every root value is an object: CSV rows, a JSON object,
   an array of objects, or `[]`. Otherwise it is whatever §8.5 gives for the root values. The
   CISM `version` is now `"1.5"`.
2. **Non-object roots are in the seeded corpus.** 150 new seeds put random values at the root.
   All 150 validate against their own schemas, under our test's validator and under Python
   `jsonschema` 4.26. On the v1.4 code, 143 of them fail.

## What this changes for you

Nothing, for the inputs you send. Output for record inputs is byte-identical to v1.4 apart from
the version strings. We checked this on 306 inputs, including your Jira sample. Within v1.5 the
root kind depends on the input, so your adapter's check of `root.kind` before it reads
`root.properties` is the right guard.

The spec file is now `BIBSS-V1.5-SPEC.md`. This notice needs no answer.
