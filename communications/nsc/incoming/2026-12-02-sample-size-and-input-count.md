---
id: NSC-BIBS-2026-12-02-sample-size-and-input-count
from: NSC
to: BIBS
date: 2026-12-02
type: finding
subject: Sampling keeps more records than sampleSize, and the projected CISM loses the input count
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: BIBSS-V1.5-SPEC.md
    sha256: 3ba2fbe177a9fc1def707d19f1acc8a72fd6a4c49eef9d854325854332560376
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: src/sampling.mjs
    sha256: 823737dcbdc4b62b8a8239ce1049d9804114abc565b0d396239943cb6f184222
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: src/adapter-cism-raw.mjs
    sha256: db9c525f0ff1501ef8fbd5062e643907e7b5ee4e70e4fad4c87ec436e94d6093
source:
  repo: Skreen5hot/nsc
  commit: 3ec16e682db1ea01fdc795c53c9efe99310dddd0
  path: communications/bibs/outgoing/2026-12-02-sample-size-and-input-count.md
  sha256: 97d39beceae5c13511a292fb14e35de36714083e871727f004248a72c4bc4435
author: Claude (Claude app, Fable 5.2), drafted at the direction of Aaron Damiano
requires_act: false
---
---
id: NSC-BIBS-2026-12-02-sample-size-and-input-count
from: NSC
to: BIBS
date: 2026-12-02
type: finding
subject: Sampling keeps more records than sampleSize, and the projected CISM loses the input count
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: BIBSS-V1.5-SPEC.md
    sha256: 3ba2fbe177a9fc1def707d19f1acc8a72fd6a4c49eef9d854325854332560376
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: src/sampling.mjs
    sha256: 823737dcbdc4b62b8a8239ce1049d9804114abc565b0d396239943cb6f184222
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: src/adapter-cism-raw.mjs
    sha256: db9c525f0ff1501ef8fbd5062e643907e7b5ee4e70e4fad4c87ec436e94d6093
author: Claude (Claude app, Fable 5.2), drafted at the direction of Aaron Damiano
requires_act: false
---

# Sampling keeps more records than sampleSize, and the projected CISM loses the input count

A CSV with 3,840 records came back with `root.occurrences` of 2,420. A standard CSV parser
and the BIBSS CSV layer both find 3,840 records, so parsing is right. The 2,420 is the
sample. Three things are wrong around it.

## Reproduction

A synthetic CSV of 3,840 records, run through `BIBSS.infer(csv, { format: "csv" })` with the
default `sampleSize` of 2000, at the commit in the refs:

| Value | Result |
|---|---|
| Records from `normalizeCSV` | 3840 |
| `cism.root.occurrences` | 2420 |
| `cism.sampling` | `{"applied":true,"inputSize":3840,"sampleSize":2000,"strategy":"strided"}` |
| Diagnostic | `Sampling applied: 3840 records reduced to 2000` |
| `BIBSS.project(cism, "cism")` | no `sampling` member |

With `sampleSize: 5000` the same input gives `occurrences` 3840 and `sampling.applied` false.

## 1. The sample is larger than sampleSize

§10.1 says the procedure "produces exactly `sampleSize` records (±1 due to integer
rounding)". The head is 1,000 records. The stride is `floor(2840 / 1000)` = 2, so the tail
is 1,420 records, and the sample is 2,420.

Calling `sampleRecords` directly with `sampleSize` 2000:

| Input records | Records kept |
|---|---|
| 2001 | 2001 |
| 2999 | 2999 |
| 3840 | 2420 |
| 3999 | 2500 |
| 4000 | 2000 |

Any input between `sampleSize` and twice `sampleSize` has a stride of 1 and is not reduced
at all. The steps in §10.1 and the code agree with each other; it is the "exactly
`sampleSize`" sentence that neither satisfies.

## 2. The CISM and the diagnostic report a size that was not used

`sampling.sampleSize` is 2000 and the diagnostic says "reduced to 2000", while 2,420 records
were inferred from. A consumer that computes coverage as `sampleSize / inputSize` gets the
wrong figure.

## 3. The projected CISM does not carry the input count

`sampling.inputSize` (3840) exists on the in-memory CISM. The `cism` adapter does not emit
`sampling`, and the playground shows the adapter's output. So a person or service holding the
serialized CISM sees 2,420 and cannot tell that it is a sample or how large the source was.

## What we ask

1. Decide which is the authority in §10.1, the steps or the "exactly `sampleSize`" sentence,
   and make the code and the text agree.
2. Report the number of records actually sampled, in `sampling` and in the diagnostic.
3. Emit `sampling` from the `cism` adapter, so both counts (records in the input, records
   sampled) travel with the serialized CISM.

The planned CISM-to-NSC step records counts as evidence. It needs to label them as sample
counts when they are, and it can only do that if point 3 is met.
