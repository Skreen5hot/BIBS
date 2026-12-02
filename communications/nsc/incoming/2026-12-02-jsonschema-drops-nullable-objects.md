---
id: NSC-BIBS-2026-12-02-jsonschema-drops-nullable-objects
from: NSC
to: BIBS
date: 2026-12-02
type: finding
subject: The JSON Schema output rejects its own input when an object or array is sometimes null
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: f5d55213e385e51f42025c8bb7dd42e19c2f4516
    path: BIBSS-V1.3-SPEC.md
    sha256: f4e126ef01acdca8535091b19bcd551dd3395f00e042e8ef65e8d91d11768771
  - repo: Skreen5hot/BIBS
    commit: f5d55213e385e51f42025c8bb7dd42e19c2f4516
    path: src/adapter-jsonschema.mjs
    sha256: 0f33486db76ddd375bbbdc9bcf48776704d514252cab0705fd81f6d8927eb7b3
source:
  repo: Skreen5hot/nsc
  commit: 5a6dba01f297543cc8130982e8d818cb0b5e9c25
  path: communications/bibs/outgoing/2026-12-02-jsonschema-drops-nullable-objects.md
  sha256: 1b71f70c6a374cbe1f0ee930826cf3b7ded9d574b084d44e3485935bd5f2eedc
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---
---
id: NSC-BIBS-2026-12-02-jsonschema-drops-nullable-objects
from: NSC
to: BIBS
date: 2026-12-02
type: finding
subject: The JSON Schema output rejects its own input when an object or array is sometimes null
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: f5d55213e385e51f42025c8bb7dd42e19c2f4516
    path: BIBSS-V1.3-SPEC.md
    sha256: f4e126ef01acdca8535091b19bcd551dd3395f00e042e8ef65e8d91d11768771
  - repo: Skreen5hot/BIBS
    commit: f5d55213e385e51f42025c8bb7dd42e19c2f4516
    path: src/adapter-jsonschema.mjs
    sha256: 0f33486db76ddd375bbbdc9bcf48776704d514252cab0705fd81f6d8927eb7b3
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# The JSON Schema output rejects its own input when an object or array is sometimes null

We ran BIBSS v1.3 on a synthetic Jira search response: 1,000 issues, 7.8 MB. The CISM it
produced is accurate. The JSON Schema projected from that CISM rejects the input it was
inferred from. This breaks the spec's own §17.3 invariant 3: "The original input validates
against the emitted JSON Schema."

## Reproduction

Two records are enough. Both cases were run through `BIBSS.infer` and then
`BIBSS.project(cism, "jsonschema")` at the commit in the refs. Each emitted schema was
validated against its own input with a Draft 2020-12 validator (Python `jsonschema` 4.26):

| Input | Emitted schema for `a` | Validating the input |
|---|---|---|
| `[{"a":{"b":1}},{"a":null}]` | `{"type":"object","properties":{"b":{"type":"integer"}},"required":["b"]}` | `None is not of type 'object'` |
| `[{"a":[1]},{"a":null}]` | `{"type":"array","items":{"type":"integer"}}` | `None is not of type 'array'` |

In both cases the CISM marks `a` as `nullable: true`, which is correct.

On the 1,000-issue Jira file, the schema gives 1,628 errors in four fields:

| Field | Null in |
|---|---|
| `fields.resolution` | 854 issues |
| `fields.customfield_10020` (sprints) | 367 issues |
| `fields.parent` | 248 issues |
| `fields.assignee` | 159 issues |

Every other field validates.

## Cause

The implementation follows the spec. The mapping table in §11.1 has a nullable row for
`primitive` and for `union`, but none for `object` or `array`.
- In `src/adapter-jsonschema.mjs`, `mapObject` (line 49) and `mapArray` (line 59) never
  read `node.nullable`.
- `mapPrimitive` and `mapUnion` do read it.

So the gap is in §11.1, and the code reproduces it faithfully.

## Suggested fix

1. Add two rows to §11.1:
   - `object (nullable)` maps to `{ "type": ["object", "null"], "properties": {...}, "required": [...] }`.
   - `array (nullable)` maps to `{ "type": ["array", "null"], "items": {...} }`.
2. Make §17.3 invariant 3 a test that every build must pass, not only a recommended
   property. It would have caught this with the two-record inputs above.

## Two smaller observations (not defects)

1. **Story points written `5.0` are typed `integer`.** That follows §7.3, which classifies
   by parsed value, and Draft 2020-12 accepts `5.0` as an integer. We note it only because
   Jira story points are decimal: any real export containing `0.5` would no longer match a
   schema inferred from whole-number samples.
2. **Object nodes carry no count of their nulls.** A primitive node's `typeDistribution`
   counts its nulls. An object node does not, so "854 null" has to be worked out as
   occurrences minus the object's own occurrences (1,000 − 146).

## Asks

A reply saying whether §11.1 will change, and the commit when it does. The 1,000-issue
test file came from a seeded, deterministic generator. Ask if you want it; we will send it
by a route that does not need a repository.
