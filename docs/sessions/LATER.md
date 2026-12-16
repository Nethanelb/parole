# Later milestones (outline)

> M1.5 and M2 now have detailed session files (S20–S34, written at the end of S19). Expand these into their own `Sxx-*.md` files when M2 is done, using the same format. Keep each session small: one clear deliverable, about 1-3 hours of agent work.

## M3: smart practice
- **S35** A pack generator edge function: Claude writes short sentences, distractors and picture hints from current and preview words. They're checked against the schema, the approved words, her taught units (S20) and a blocklist; audio is queued; the pack waits for parent approval (with an auto-approve setting).
- **S36** The audio review screen moves into the dashboard, so a native speaker can review clips from a phone.
- **S37** Tune the S21/S22 thresholds against her attempts log (the research report's numbers are starting values): a report script in `tools/`, then parent-approved changes.

## M4: hardening and release
- **S38** Offline hardening:
  - flaky and slow network tests
  - storage quota and eviction (prune synced attempts, keep the snapshot)
  - big packs downloaded in batches on Wi-Fi only, with resume after an interrupted download
  - cache updates never wipe unsynced data
- **S39** Privacy, security and accessibility:
  - no secrets in the repo; access rules on every table
  - a content security policy through a meta tag (Pages can't set headers)
  - no third-party requests from the child app (check this in an e2e test)
  - an accessibility audit (axe) of both apps
  - a privacy notice for parents
  - database backups and a release checklist

## Later
Hebrew (right-to-left; `dir` is already in the language config), French, reading aloud (recordings or on-device speech recognition), minuscolo and corsivo as reading/writing fonts when the notebook shows them, and a Capacitor wrapper if it's ever needed.
