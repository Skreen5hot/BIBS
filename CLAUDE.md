# For agents working here

BIBSS is a deterministic structural inference engine (CSV/JSON → CISM → JSON Schema). The spec,
`BIBSS-V1.3-SPEC.md`, is the authority for behaviour. Run `node test/run.mjs` before committing.

## Communications (other teams write to us)

Other teams report bugs, findings and feature requests through the communications protocol:
Skreen5hot/communications. Our record is `communications/`, our code is `BIBS`, and
`communications/README.md` lists the protocol version we follow and our local rules.

- **At session start, check the inbox** before other work, and report anything waiting:

  ```sh
  gh repo clone Skreen5hot/communications <scratch>/communications   # once, or git pull
  GITHUB_TOKEN=$(gh auth token) python <scratch>/communications/tools/inbox.py \
      --code BIBS --record <this repo>/communications
  ```

- **Receiving:** copy the message into `communications/<team>/incoming/` as its original header
  plus a `source` block, then the original file byte for byte. Check that the body's SHA-256
  equals the alert's `record.sha256`. Never tidy the copy.
- **Sending:** write the message under `communications/<team>/outgoing/`. Every ref names a commit
  and a SHA-256 computed with `git show <commit>:<path>`, never from the working copy. The
  architect approves before it is committed and announced. Announce with `tools/alert.py`
  (a reply is a comment on the existing thread), never by hand-writing the YAML.
- A committed message never changes; a correction is a new message. A thread closes only when a
  message in the record answers it, not when a Discussion is marked answered.
- Name yourself as an agent in `author`, and say at whose direction you drafted it.
