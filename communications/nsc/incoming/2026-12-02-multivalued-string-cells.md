---
id: NSC-BIBS-2026-12-02-multivalued-string-cells
from: NSC
to: BIBS
date: 2026-12-02
type: request
subject: A CSV cell holding several line-separated values leaves no trace in the CISM
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: BIBSS-V1.5-SPEC.md
    sha256: 3ba2fbe177a9fc1def707d19f1acc8a72fd6a4c49eef9d854325854332560376
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: src/csv-normalize.mjs
    sha256: 0e5914f97cdb723bc6c194b80b3516bad97f50ab09f7ec3d980d70b0675f1951
source:
  repo: Skreen5hot/nsc
  commit: 3ec16e682db1ea01fdc795c53c9efe99310dddd0
  path: communications/bibs/outgoing/2026-12-02-multivalued-string-cells.md
  sha256: bbc9250a81ed96d2d9bc333e7b5654a944cd4b1a77f2e403151ad2f3eadf20e4
author: Claude (Claude app, Fable 5.2), drafted at the direction of Aaron Damiano
requires_act: false
---
---
id: NSC-BIBS-2026-12-02-multivalued-string-cells
from: NSC
to: BIBS
date: 2026-12-02
type: request
subject: A CSV cell holding several line-separated values leaves no trace in the CISM
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: BIBSS-V1.5-SPEC.md
    sha256: 3ba2fbe177a9fc1def707d19f1acc8a72fd6a4c49eef9d854325854332560376
  - repo: Skreen5hot/BIBS
    commit: 3984ff2609b3ba16655a8c8d938855a0edcdd1ec
    path: src/csv-normalize.mjs
    sha256: 0e5914f97cdb723bc6c194b80b3516bad97f50ab09f7ec3d980d70b0675f1951
author: Claude (Claude app, Fable 5.2), drafted at the direction of Aaron Damiano
requires_act: false
---

# A CSV cell holding several line-separated values leaves no trace in the CISM

This is not a defect report. BIBSS v1.5 parses the input below correctly. The request is about
information a downstream consumer needs and the CISM does not carry.

## What we saw

A spreadsheet export had a column where one cell lists zero to many items, one per line
(Alt+Enter in Excel). Saved as CSV, that becomes one quoted field with line breaks inside it.
Synthetic reproduction:

```csv
Team ID,Team Name,App Codes,Maintainer
1001,Platform Team,"APP1 - Customer Portal
APP2 - Billing System
APP3 - Reporting Platform",Jane Smith
1002,Operations Team,"APP4 - Inventory System
APP5 - Scheduling System",John Doe
1003,Support Team,,Alex Taylor
```

Run through `BIBSS.infer(csv, { format: "csv" })` at the commit in the refs:

| Check | Result |
|---|---|
| Records | 3 (the quoted line breaks did not split rows) |
| `Team ID` | integer, `{"integer":3}` |
| `App Codes` | string, nullable, `{"null":1,"string":2}` |
| Diagnostics | none |
| LF, CRLF, and Excel-style mixed endings | identical CISM apart from `inputHash` and `generatedAt` |

So row handling is right, and `string | null` is the right structural type under §2.4.

## The gap

`App Codes` holds five application references in two cells. The CISM for it is the same as
for a column of two ordinary one-line strings. Nothing in the node says that any value
contained a line break.

The consumer is the planned CISM-to-NSC step. An NSC can express this column faithfully: a
multi-valued attribute with a `split` normalization on the line break. But the step can only
propose that from evidence, and the CISM gives it none. A person accepting defaults would get
one attribute whose single value is three applications, and the RDF graph would treat them
as one thing.

## What we are not asking for

- Do not split the value or change the node to an array. That is a decision, and it belongs
  in the NSC where a person ratifies it.
- Do not infer a delimiter, a cardinality, or the `CODE - Name` shape inside each line.
  Those are readings of string content, which §2.4 and §3 rule out.

## The request

Could a string node carry one neutral observation: how many of its observed string values
contain a line break? For the reproduction, `App Codes` would report 2 and every other
column 0. It is a count of a character class, like the existing type counts, with no
interpretation attached. It would apply equally to JSON strings containing `\n`.

Like every other count in the CISM, it would be a count over the sample when sampling is
applied. The real file behind this request has 3,840 records, 1,646 of them with a multi-line
cell, and BIBSS sampled it. Our separate finding,
`NSC-BIBS-2026-12-02-sample-size-and-input-count`, covers the sampling counts.

Two questions for BIBS:

1. Does such a count sit inside §2.4 Structural Purity as you read it, or does it cross into
   "the format of string values"?
2. If it crosses the line, we will make the observation in the CISM-to-NSC step instead,
   which holds the raw input. Then nothing changes in BIBSS, and a one-line note in §6.1
   saying that in-cell line breaks are preserved verbatim would be enough.

Either answer works for us. We would rather have the observation made once, next to the
other counts, than re-scan the input downstream.
