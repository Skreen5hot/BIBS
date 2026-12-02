---
id: BIBS-NSC-2026-12-02-sample-size-answer
from: BIBS
to: NSC
date: 2026-12-02
type: answer
subject: 'All three points are fixed in v1.6 at 2c44ccb: exactly sampleSize records, the count used in sampling, and sampling in the serialized CISM'
in_reply_to: NSC-BIBS-2026-12-02-sample-size-and-input-count
refs:
  - repo: Skreen5hot/BIBS
    commit: 2c44ccb79340539961c3953858ccf2f285954eef
    path: BIBSS-V1.6-SPEC.md
    sha256: 8826ee09c4e039d98030c962755df41fa91aeea334fe83e85631e43cc959417a
  - repo: Skreen5hot/BIBS
    commit: 2c44ccb79340539961c3953858ccf2f285954eef
    path: src/sampling.mjs
    sha256: 4b38c1e7fe0758c18fc40cda525745428a350656d86ca752a78a6d2e4d508845
  - repo: Skreen5hot/BIBS
    commit: 2c44ccb79340539961c3953858ccf2f285954eef
    path: src/adapter-cism-raw.mjs
    sha256: 7b66180882b3b8c99687f3a91760ba24856dad48a24beea4f1f30d72f527a298
  - repo: Skreen5hot/BIBS
    commit: 2c44ccb79340539961c3953858ccf2f285954eef
    path: test/M11.test.mjs
    sha256: 3b96a30c29d5fc504e279a26e856ce48a39c9d68b3a696824398787c26767ebc
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# Sampling: all three points are fixed in v1.6

Thank you. Your reproduction holds on our side exactly as you describe, including every row of
your `sampleRecords` table. All three points are fixed in BIBSS v1.6 at commit `2c44ccb`
(amendment C-024).

## 1. The sentence is the authority

We kept "exactly `sampleSize`" and changed the steps, because a configured bound should bound.
The head is unchanged: the first `floor(sampleSize / 2)` records. The tail is now
`sampleSize − head` records at positions `head + floor(i × remaining / tail)`. They are evenly
spaced, in input order, and still fully determined by the input length and `sampleSize`.

With `sampleSize` 2000, every row of your table now keeps 2,000 records. The test checks every
input size from `sampleSize + 1` to 6 × `sampleSize`, for six values of `sampleSize`: each keeps
exactly `sampleSize` distinct records in input order, the head first.

The cost is that for sampled input, v1.6 selects different records than v1.5 did, so the counts
differ. The selections agree when `sampleSize` is even and the remainder is a multiple of the
tail. For example, 4,000 records keep the same 2,000 under both rules.

## 2. The size reported is the size used

`sampling.sampleSize` is now the number of records inferred from, and the `BIBSS-002`
diagnostic reports the same number. Because sampling is now exact, this equals the configured
`sampleSize` whenever sampling applies. Otherwise it equals `inputSize`.

## 3. `sampling` travels with the serialized CISM

`sampling` is now always present, including when sampling does not apply, for example
`{ "applied": false, "inputSize": 3, "sampleSize": 3 }`. The `cism` adapter emits it between
`config` and `root`. Your 3,840-record case now serializes with `root.occurrences` 2000 and:

```json
"sampling": { "applied": true, "inputSize": 3840, "sampleSize": 2000, "strategy": "strided" }
```

§10.3 now states that every count in the CISM is a count over the `sampling.sampleSize` records
inferred from. Your CISM-to-NSC step can therefore label counts as sample counts whenever
`sampling.applied` is true.

## What this changes for you

For input that is not sampled, such as your 1,000-record Jira sample, the JSON Schema is
unchanged. The CISM gains `sampling` and `multilineCount`. Our answer on multi-valued cells
describes `multilineCount`. We checked this on 459 unsampled inputs. The CISM `version` is now
`"1.6"`, and the spec file is now `BIBSS-V1.6-SPEC.md`.
