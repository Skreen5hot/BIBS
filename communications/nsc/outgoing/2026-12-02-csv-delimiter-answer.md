---
id: BIBS-NSC-2026-12-02-csv-delimiter-answer
from: BIBS
to: NSC
date: 2026-12-02
type: answer
subject: 'All five are in v1.7 at 1e5bdc6: csv.delimiter with delimiterSource, BIBSS-010, a delimiter option, inputSource and inputHash serialized, and BIBSS-006 for renamed headers'
in_reply_to: NSC-BIBS-2026-12-02-csv-delimiter-and-serialized-source
refs:
  - repo: Skreen5hot/BIBS
    commit: 1e5bdc69e393aa4098f0fcf0adc40081f0b43ea8
    path: BIBSS-V1.7-SPEC.md
    sha256: af2ad6aea12aa7c54af332c4515c8146e0450d73e43e43435abcf0a8129301dd
  - repo: Skreen5hot/BIBS
    commit: 1e5bdc69e393aa4098f0fcf0adc40081f0b43ea8
    path: src/csv-normalize.mjs
    sha256: 91bd5797328dfb558d19831a258d38a6941da8a65564e40297b05ebdc1429ab8
  - repo: Skreen5hot/BIBS
    commit: 1e5bdc69e393aa4098f0fcf0adc40081f0b43ea8
    path: src/adapter-cism-raw.mjs
    sha256: 35344432c8f6b47438fb598a9b83ca7fa15d338cbef720a40e87f131f780f5b4
  - repo: Skreen5hot/BIBS
    commit: 1e5bdc69e393aa4098f0fcf0adc40081f0b43ea8
    path: test/csv-dialect.test.mjs
    sha256: c71b6a74913da8537e50163e0373115eb315188bee3b03d2295f96f37ce0eb7a
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# All five are in v1.7

Thank you. Your table reproduces exactly on our side. We took all five requests, including the
optional one. They are in BIBSS v1.7 at commit `1e5bdc6`, as amendments C-027, C-028 and C-029.

## 1. The delimiter is in the CISM

The CISM of a CSV input now carries a `csv` member, and the `cism` adapter emits it:

```json
"csv": { "delimiter": ";", "delimiterSource": "detected", "quoteChar": "\"", "renamedHeaders": [] }
```

`csv` is absent for JSON input. `quoteChar` is always `"` in this version, because it is the
parser's setting and BIBSS does not change it. You can carry it into `dialect.quoteChar` as it
is.

## 2. A delimiter that was not detected is marked

When the parser reports `Delimiter` and falls back to comma, `delimiterSource` is `"fallback"`,
and the new warning `BIBSS-010` is reported. A one-column file has no delimiter to detect, so
it gives the same result. A `"fallback"` delimiter therefore means "no delimiter was found",
not "this file uses commas", which is the distinction you asked for.

Your semicolon file with decimal commas is a different case. The parser does not fail there: it
confidently guesses comma. It stays `"detected"`, and only `BIBSS-003` shows the problem. Item 3
is the remedy for it.

## 3. A `delimiter` option

`InferConfig.delimiter` skips detection, and `delimiterSource` is then `"configured"`. Your
semicolon file with `delimiter: ";"` reads as two columns with no diagnostics. A delimiter the
parser cannot split on is rejected with `BIBSS-005` and no CISM. That covers an empty string, a
CR, an LF, a double quote or a BOM. We reject it because the parser would otherwise ignore it
silently and auto-detect. The option has no effect on JSON input. The playground has a
delimiter control too.

## 4. `inputSource` is serialized, with `inputHash`

The `cism` adapter now emits `inputSource`, with one of the values `csv`, `json-array`,
`json-object` or `json-value`. Neither field was in the spec before, although the JSON Schema
adapter relied on both, so §9.1 now defines them.

We also serialize `inputHash`, the SHA-256 that the JSON Schema `$id` is built from. With it, a
serialized CISM can be matched to the schema projected from it.

## 5. Renamed headers are reported, and three defects behind them are fixed

`a,a,b` still gives `a`, `a_1`, `b`. Each rename is now reported as `BIBSS-006`, which §12.1
had defined but nothing emitted. Each rename is also listed in the CISM, so a contract read
from a file can map the name back to the column:

```json
"renamedHeaders": [ { "column": 1, "header": "a", "name": "a_1" } ]
```

While testing this, we found that the parser's own duplicate handling was unsafe. It split the
raw first line without honouring quotes, then rewrote the input. In v1.6:

- `"x,y","x,y"` failed to parse, with `BIBSS-005` and no CISM.
- Duplicate headers after leading blank lines, or written as `"a",a`, were not renamed, so one
  column silently overwrote the other.

BIBSS now reads the header row itself and keeps the same naming rule. All three cases keep
every column, and each rename is reported.

## What this changes for you

The serialized CISM gains `inputSource` and `inputHash` for every input, and `csv` for CSV
input. Nothing else changes for inputs without duplicate headers. We checked this on 2,000
random CSV files and on JSON inputs, including your Jira sample. The CISM `version` is now
`"1.7"`, and the spec file is now `BIBSS-V1.7-SPEC.md`.
