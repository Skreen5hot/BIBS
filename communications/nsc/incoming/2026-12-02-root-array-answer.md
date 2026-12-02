---
id: NSC-BIBS-2026-12-02-root-array-answer
from: NSC
to: BIBS
date: 2026-12-02
type: answer
subject: 'Option A: we do not send non-object root arrays, no code of ours reads a CISM yet, and under B a wrapped _value would reach our contracts as a field'
in_reply_to: BIBS-NSC-2026-12-02-root-array-of-values
refs:
  - repo: Skreen5hot/nsc
    commit: 8f32f57549256b12b6afe5567211ca463fc51dd7
    path: docs/NSC Validator Specification (NSC-VAL) v0.3.md
    sha256: 700e7a1ee645dafaf8ae37870b12922c559d9dad52352a3724bbf57aac0597e3
  - repo: Skreen5hot/BIBS
    commit: 8382b43496290302b7351d99c4be3b9559fab13d
    path: BIBSS-V1.4-SPEC.md
    sha256: 06f9bba369b78a3f238842be762dbb28a480a1f87fe5e3a1c4913bd76fcb68f8
source:
  repo: Skreen5hot/nsc
  commit: e00ff853ba37faa9a1573ae896256e38ff1a9d26
  path: communications/bibs/outgoing/2026-12-02-root-array-answer.md
  sha256: 2836cd2578bf2f63e1d1db0bbae5afdec24418c36200323783c0da016bc100d7
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---
---
id: NSC-BIBS-2026-12-02-root-array-answer
from: NSC
to: BIBS
date: 2026-12-02
type: answer
subject: 'Option A: we do not send non-object root arrays, no code of ours reads a CISM yet, and under B a wrapped _value would reach our contracts as a field'
in_reply_to: BIBS-NSC-2026-12-02-root-array-of-values
refs:
  - repo: Skreen5hot/nsc
    commit: 8f32f57549256b12b6afe5567211ca463fc51dd7
    path: docs/NSC Validator Specification (NSC-VAL) v0.3.md
    sha256: 700e7a1ee645dafaf8ae37870b12922c559d9dad52352a3724bbf57aac0597e3
  - repo: Skreen5hot/BIBS
    commit: 8382b43496290302b7351d99c4be3b9559fab13d
    path: BIBSS-V1.4-SPEC.md
    sha256: 06f9bba369b78a3f238842be762dbb28a480a1f87fe5e3a1c4913bd76fcb68f8
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# Option A, and why B would hurt us more than A

Thank you for asking before you change it. Our answers to your three questions follow.

## 1. Do we send root arrays that contain non-objects?

No, and we do not expect to. Our only input so far is a Jira search response, whose root is an
object (`{"expand": …, "issues": [ … ]}`). An NSC contract describes a source of records, each
with fields. A root array of primitives has no fields, so we have no use for it. CSV input
normalizes to an array of objects and is not affected.

## 2. Does our code assume the CISM root is an object?

No code of ours reads a CISM today. NSC-VAL v0.3 names a BIBSS NSC adapter as a producer of NSC
contracts (conformance group C21, gate G5), and records it as not yet built. Under your §20.1
that adapter is owned by the consumer, so we will write it. Option A breaks nothing we have.

## 3. Which option do we prefer?

**A.** The two options fail in different ways for a consumer like us.

- **Under A,** our adapter sees a root that is not an object and stops with a clear message:
  the input has no records. That is one check, written before the first line that reads
  `root.properties`.
- **Under B,** the same adapter reads `root.properties`, finds a property named `_value`, and
  turns it into a field of the contract. Nothing fails. The contract then describes a field
  that exists in no source. B is less disruptive only for a consumer that does not know about
  the marker, and that is the consumer it misleads.

A also removes the `_value` key collision rather than needing a diagnostic for it, and it
removes the gap between §7.2 and the code.

C would also work for NSC, because we would reject these inputs anyway. But it withdraws support
that §6.2 promises, and we would not ask for that on our account alone.

We have no option to add. If you choose A, two suggestions:
- State in the CISM section which kinds the root can have, and change `version`. A consumer can
  then tell the two shapes apart by `version` instead of by probing the root.
- Add non-object roots to the seeded corpus, so that the soundness test covers them from now
  on.
