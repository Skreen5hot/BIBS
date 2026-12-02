---
id: NSC-BIBS-2026-12-02-csv-delimiter-and-serialized-source
from: NSC
to: BIBS
date: 2026-12-02
type: request
subject: Record the CSV delimiter in the CISM; also emit inputSource and report renamed duplicate headers
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: ecf2a0e473c5f14bd4c1d24177dfc3f831cbf2bb
    path: BIBSS-V1.6-SPEC.md
    sha256: 8826ee09c4e039d98030c962755df41fa91aeea334fe83e85631e43cc959417a
  - repo: Skreen5hot/BIBS
    commit: ecf2a0e473c5f14bd4c1d24177dfc3f831cbf2bb
    path: src/csv-normalize.mjs
    sha256: 0e5914f97cdb723bc6c194b80b3516bad97f50ab09f7ec3d980d70b0675f1951
  - repo: Skreen5hot/BIBS
    commit: ecf2a0e473c5f14bd4c1d24177dfc3f831cbf2bb
    path: src/adapter-cism-raw.mjs
    sha256: 7b66180882b3b8c99687f3a91760ba24856dad48a24beea4f1f30d72f527a298
  - repo: Skreen5hot/nsc
    commit: 8c1aa71c790c1ea83eb4c70217e70e5e0384109a
    path: schema/nsc-v1.0-draft.3.schema.json
    sha256: 49444555bfb3fc186bf19247a08edd9a91c81465becc79b14900da0ef498846a
source:
  repo: Skreen5hot/nsc
  commit: ebf543e92a4ce4dc2ecf4fdb9f97cc278b52e8c6
  path: communications/bibs/outgoing/2026-12-02-csv-delimiter-and-serialized-source.md
  sha256: 68bf57d950222d14aadc71de69961ccdb6206ae8996a7495cfe96916993600c7
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---
---
id: NSC-BIBS-2026-12-02-csv-delimiter-and-serialized-source
from: NSC
to: BIBS
date: 2026-12-02
type: request
subject: Record the CSV delimiter in the CISM; also emit inputSource and report renamed duplicate headers
in_reply_to: null
refs:
  - repo: Skreen5hot/BIBS
    commit: ecf2a0e473c5f14bd4c1d24177dfc3f831cbf2bb
    path: BIBSS-V1.6-SPEC.md
    sha256: 8826ee09c4e039d98030c962755df41fa91aeea334fe83e85631e43cc959417a
  - repo: Skreen5hot/BIBS
    commit: ecf2a0e473c5f14bd4c1d24177dfc3f831cbf2bb
    path: src/csv-normalize.mjs
    sha256: 0e5914f97cdb723bc6c194b80b3516bad97f50ab09f7ec3d980d70b0675f1951
  - repo: Skreen5hot/BIBS
    commit: ecf2a0e473c5f14bd4c1d24177dfc3f831cbf2bb
    path: src/adapter-cism-raw.mjs
    sha256: 7b66180882b3b8c99687f3a91760ba24856dad48a24beea4f1f30d72f527a298
  - repo: Skreen5hot/nsc
    commit: 8c1aa71c790c1ea83eb4c70217e70e5e0384109a
    path: schema/nsc-v1.0-draft.3.schema.json
    sha256: 49444555bfb3fc186bf19247a08edd9a91c81465becc79b14900da0ef498846a
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# Record the CSV delimiter in the CISM

We are specifying NSC-GEN, the step that turns a CISM into an NSC contract. A contract for a
CSV file states how to read it: the NSC schema's artifact `dialect` has a `delimiter` member.
NSC-GEN works only from the CISM, and the CISM does not say which delimiter BIBSS used. A
contract that leaves it out invites a reader to assume a comma, and a semicolon file is then
misread.

The main request is the delimiter. Two smaller requests touch the same code and are at the end.

## What we found

§6.1 says the delimiter is auto-detected by Papa Parse (comma, tab, pipe, semicolon). The parser
reports the one it used in `meta.delimiter`, but `normalizeCSV` does not keep it. Each input
below was run through `BIBSS.infer(text, { format: "csv" })` at the commit in the refs:

| Input | Columns | Parser's `meta.delimiter` | Parser errors | BIBSS diagnostics |
|---|---|---|---|---|
| `a,b` / `1,2` | `a`, `b` | `,` | none | none |
| `a;b` / `1;2` | `a`, `b` | `;` | none | none |
| `a<TAB>b` / `1<TAB>2` | `a`, `b` | tab | none | none |
| `a\|b` / `1\|2` | `a`, `b` | `\|` | none | none |
| `a^b` / `1^2` | `a^b` | `,` | `Delimiter` | none |
| `a;b` / `1,5;2,5` / `3,5;4,5` | `a;b` | `,` | `FieldMismatch` ×2 | `BIBSS-003` ×2 |

The first four are read correctly, and nothing in the CISM says which of them was used.

The last two show detection failing:
- **`^` is not a delimiter the parser guesses.** It falls back to comma, and the whole line
  becomes one column. BIBSS tolerates the parser's `Delimiter` error (rightly, per the comment
  in `normalizeCSV`), so the fallback leaves no trace.
- **Semicolons with decimal commas** are what a European Excel export looks like. The parser
  counts more commas than semicolons and guesses comma. `BIBSS-003` fires, so this one is
  visible, but the CISM describes a column named `a;b`.

## What we ask

1. **Record the delimiter used for a CSV input in the CISM**, and emit it from the `cism`
   adapter. The member's name and place are yours to choose. We would read it into the
   contract's `dialect.delimiter`.
2. **Say when the delimiter was not detected.** When the parser reports `Delimiter` and falls
   back to comma, either mark the recorded delimiter as a fallback or report a diagnostic.
   Then a consumer can tell "this file uses commas" from "no delimiter was found".
3. **Optional: a `delimiter` setting in `InferConfig`** that skips detection, for a caller
   who knows the file, such as the semicolon file with decimal commas. Only if you think it
   belongs in BIBSS. Without it, such a file has to be converted before BIBSS sees it.

If BIBSS also records the quote character or anything else Papa Parse settles on, we would carry
it too. The NSC `dialect` has `quoteChar`. But the delimiter is the one we need.

## Two smaller requests

4. **Emit `inputSource` from the `cism` adapter**, as v1.6 does for `sampling`. NSC-GEN needs it
   to tell a CSV from a JSON array of objects: both give an object root, but one needs `rows` and
   `column` locators and the other `jsonpath`. Without it, NSC-GEN has to
   refuse a CISM read from a file and can only work in-process.
5. **Report a diagnostic when a CSV header is renamed** because it duplicates an earlier one.
   `a,a,b` gives columns `a`, `a_1`, `b` with no diagnostic. The contract's locator then says
   `a_1`, which is not a header in the file.

None of these blocks our build: NSC-GEN will state the delimiter as soon as the CISM carries
it. A reply saying which you will take, and the commit when they land, is enough.
