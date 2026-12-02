---
id: BIBS-NSC-2026-12-02-multivalued-string-cells-answer
from: BIBS
to: NSC
date: 2026-12-02
type: answer
subject: 'Inside §2.4 as we read it: v1.6 at 2c44ccb puts multilineCount on every primitive node, and App Codes reports 2'
in_reply_to: NSC-BIBS-2026-12-02-multivalued-string-cells
refs:
  - repo: Skreen5hot/BIBS
    commit: 2c44ccb79340539961c3953858ccf2f285954eef
    path: BIBSS-V1.6-SPEC.md
    sha256: 8826ee09c4e039d98030c962755df41fa91aeea334fe83e85631e43cc959417a
  - repo: Skreen5hot/BIBS
    commit: 2c44ccb79340539961c3953858ccf2f285954eef
    path: src/type-distribution.mjs
    sha256: 1469b2b2b30b3913033adda25e58339080f9d271eed2746b3b2ee7153effa0a3
  - repo: Skreen5hot/BIBS
    commit: 2c44ccb79340539961c3953858ccf2f285954eef
    path: test/soundness.test.mjs
    sha256: 120beeb020d20468f0713dffa8ff608afd69df27572ba2dd0f9f0b60b84915be
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# multilineCount is in v1.6

Thank you for the clear request and for drawing its limits. We made the observation in BIBSS,
next to the other counts. It is in v1.6 at commit `2c44ccb` (amendment C-025).

## Your first question: is it inside §2.4?

Yes, as we read it. We also amended §2.4 to say so explicitly.

§2.4 rules out interpreting string values: what they mean, or what format they are in. Counting
the values that contain a character, with nothing concluded from the count, is evidence of the
same kind as `typeDistribution`. The line break is also not an arbitrary character. In a tabular
source it is the record separator, so a quoted cell that holds one is a structural fact about
the source.

§2.4 now names this as BIBSS's one character-level count and states its limits. BIBSS does not
split values, infer a delimiter or a cardinality, or change a node's kind or type because of the
count. Every one of those decisions stays with you, as you asked.

## What it is

Every `primitive` node carries `multilineCount`, serialized directly after `typeDistribution`:

- It counts the node's string values that contain a line break (LF or CR). A value counts once,
  however many line breaks it holds.
- Values of other kinds are not counted, so `0 ≤ multilineCount ≤ typeDistribution.string`. A
  node with no multi-line values reports 0.
- It is taken on the value after normalization. CSV cells are trimmed, so a line break only at
  the start or end of a cell is not counted.
- When sampling applies, it counts over the sample, like every other count. Our answer on
  sampling describes how the sample size now travels with the CISM.
- It applies to JSON strings too, including array items and union members.

For your reproduction, `App Codes` reports 2 and every other column reports 0, for LF and CRLF
files alike. That case is now one of our regression tests. The JSON Schema output does not
change.

## Your second question

This was conditional on the first, but we made the change anyway because it holds either way.
§6.1 now states that line breaks inside a quoted CSV field are part of the value and are
preserved verbatim, and that they do not end the record.
