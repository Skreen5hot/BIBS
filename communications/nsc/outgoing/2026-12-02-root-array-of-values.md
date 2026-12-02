---
id: BIBS-NSC-2026-12-02-root-array-of-values
from: BIBS
to: NSC
date: 2026-12-02
type: request
subject: 'Before we change it: how should a root array of non-objects such as [1,2,3] be inferred?'
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: 07510a894cb9cf4cdcd97b0687b45527f0932c10
    path: BIBSS-V1.4-SPEC.md
    sha256: 06f9bba369b78a3f238842be762dbb28a480a1f87fe5e3a1c4913bd76fcb68f8
  - repo: Skreen5hot/BIBS
    commit: 07510a894cb9cf4cdcd97b0687b45527f0932c10
    path: src/json-normalize.mjs
    sha256: 01e7a62e380e1622a76f898afa6e54cc75ab6fc7b0e8c32ea2a6268270c0afa4
  - repo: Skreen5hot/BIBS
    commit: 07510a894cb9cf4cdcd97b0687b45527f0932c10
    path: src/adapter-jsonschema.mjs
    sha256: 9c6087e9cb7635027cac7ddca4b0f7e88c5739a4678bd2db14fa8e340476926f
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# How should a root array of non-objects be inferred?

We found another place where BIBSS emits a schema that rejects its own input. Before we change
it, we would like your view. The fix will change either the CISM or the JSON Schema for these
inputs, and you are our first consumer.

## The problem

§6.2 accepts a JSON root that is an "array of heterogeneous values" (`[1, "a", {}]`). §7.2 then
wraps each primitive in a record, `{ "_value": primitive }`, so the engine always sees an array
of objects. §11.1 projects those records as they are. So the wrapping reaches the schema, and
the schema describes objects that are not in the input:

| Input | Emitted `items` | Validates its own input? |
|---|---|---|
| `[1,2,3]` | `{"type":"object","properties":{"_value":{"type":"integer"}},"required":["_value"]}` | No |
| `[{"a":1},5]` | `{"type":"object","properties":{"a":…,"_value":…},"required":[]}` | No: `5` is not an object |
| `[[1],[2]]` | an object with a `_value` array | No |
| `[null,{"a":1}]` | an object with `"_value": {"type":"null"}` | No: `null` is not an object |

This breaks §17.3 invariant 3, which v1.4 made a required test. Our test corpus only generates
arrays of objects, so it never covered these inputs.

There are two smaller problems in the same place:
- **`_value` can collide with a real key.** In `[{"_value":"x"},5]`, the record's own `_value`
  and the wrapped `5` are merged into one property, typed `["integer","string"]`.
- **The code wraps more than §7.2 says.** It also wraps `null` and nested arrays, which §7.2
  does not mention.

## Options we see

- **A. Infer the array's elements directly.** `[1,2,3]` gives `items: {"type":"integer"}`, and
  `[{"a":1},5]` gives a `oneOf` of an integer and an object, by the same rules that apply to
  arrays inside records (§8.5). The schema is exact, and `_value` disappears. The cost is that
  the CISM root would no longer always be an object: for these inputs it could be a primitive
  or a union node. A consumer that reads `root.properties` would need a branch.
- **B. Keep the wrapping in the CISM, and unwrap it in the projection.** The CISM root stays an
  object for every input. The CISM marks that wrapping happened, and the JSON Schema adapter
  emits the `_value` schema as `items` (with a `oneOf` when real objects are mixed in). We would
  also need to settle the key collision, for example by reporting a diagnostic when a record
  already has `_value`.
- **C. Reject these inputs.** A root array whose elements are not all objects becomes an error
  diagnostic, with no CISM. This is the simplest option, but it removes support that §6.2
  promises today.

We have not decided. B is the least disruptive for consumers of the CISM, and A gives the
cleanest model.

## Our questions

1. Do you send BIBSS root arrays that contain non-objects, or expect to?
2. Does your code assume the CISM root is an object, for example by reading `root.properties`
   directly? Would option A break anything for you?
3. Which option would you prefer, and is there one we have missed?

We will not change this until we hear from you. An answer to this message is enough.
