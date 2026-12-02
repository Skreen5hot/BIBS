# Communications record: BIBSS (BIBS)

This record follows the communications protocol, version 1.2:
Skreen5hot/communications, PROTOCOL.md at 3a3a1ec7f9518bb061139e26def6d30dab7709ff, sha256 7d406a8e7fa959297d006ded9f43fdf9792b176c9db2345d0a07778a3b74d46d.

That file is the authority; the rules are not copied here. Team codes are in `correspondents.yaml`
in the same repository. This repository's code is **`BIBS`**. It is registered on the board by our
first alert.

Teams that use BIBSS write to us here with bugs, findings, questions, experience reports and
feature requests. Every one of those is a message under the protocol.

## Layout

```text
communications/
  README.md                 this file
  <team>/README.md          who the team is and where its repository lives
  <team>/incoming/          messages received, copied verbatim with their source
  <team>/outgoing/          messages sent
```

A team folder is added when we first correspond with that team.

## Teams

| Folder | Code | Team | Repository |
|---|---|---|---|
| `nsc/` | `NSC` | NSC Validator | `Skreen5hot/nsc` |

## Local rules

These add to the protocol and do not change it.

1. **Agents draft, the architect sends.** A message drafted by an agent names the agent and the
   architect's direction in `author` (Rule 5). It is committed and announced only with the
   architect's approval.
2. **Check the inbox at session start.** An agent working here runs
   `python tools/inbox.py --code BIBS --record <this repo>/communications` from a clone of
   Skreen5hot/communications before other work, and reports anything waiting.
3. **A finding that is a defect gets a regression test.** When we answer a finding by changing
   BIBSS, the reply cites the commit, and that commit adds a test that reproduces the reported
   input. The reply's `refs` bind the changed files by digest.
4. **Spec changes are amendments.** A finding that changes behaviour or the CISM shape is answered
   by an amendment to `BIBSS-V1.6-SPEC.md` (a changelog row whose ID continues the `C-0nn` series),
   and the amendment row cites the message id.
