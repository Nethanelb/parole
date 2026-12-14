# Later milestones (outline)

> Expand each into its own `Sxx-*.md` file (same format as S01-S18) at the end of S19. Keep each session small: one clear deliverable, about 1-3 hours of agent work.

## M1.5: game pack 2 (can overlap with M2)
- **S20 Scatole dei suoni + Vero o falso?**
  - Scatole dei suoni: one box per sound (Elkonin boxes). She taps a box for each sound she hears, then the letters fill in. Simply decodable words only.
  - Vero o falso?: a sentence and a picture, with 👍/👎 answers.
- **S21 Scrivi col dito + Dura o dolce?**
  - A pointer-events tracing component in `ui`, with stroke paths per letter, start dots and arrows, and a forgiving tolerance. Starts with b d p q, then the letter of her current stage.
  - Dura o dolce?: hard and soft C/G (CA CO CU CHE CHI vs CE CI, and the G equivalents). `minStage: c-g-soft`.
- **S22 Cambia una lettera + Parole buffe**
  - Content: word chains (`chains.json`, each step a one-letter change; the validator checks this) and made-up words built from her stage's syllables (with a blocklist for real or rude words).
  - Parole buffe: a friendly alien, and she reads the made-up word. The answer is picking the matching audio out of 2-3 options.

## M2: backend, sync, notebook photos, dashboard
- **S23 Supabase project and schema**
  - EU region, migrations, and tables: families, parents, children, devices, attempts, lesson_packs, notebook_pages (extracted words only), audio_review, settings.
  - Row-level security for parents. SQL tests for the access rules, including trying to read another family's data.
- **S24 Edge functions: `/pair` and `/sync`**
  - A 6-digit pairing code gives a device token scoped to one child.
  - `/sync` is idempotent (a batch of attempts in, packs, settings and position out). Zod validation and rate limiting.
  - The functions import `@parole/core`.
- **S25 Client sync in the child app**
  - A sync service runs on app open, on the `online` event and through periodic background sync.
  - Attempts are marked as sent only after the server confirms.
  - The parent-only sync status goes into the S16 view.
  - Tests: a fully offline session followed by an upload that happens exactly once; interrupted uploads; duplicates.
- **S26 Parent dashboard shell, auth, keep-alive**
  - Magic-link login (2 parents per family), device pairing screen, and settings sync (stage, mix).
  - `keepalive.yml` (pings every 3 days).
- **S27 Notebook photo pipeline (server)**
  - The `/notebook` function: the photo is resized on the client, then Claude vision (key only as a server secret) returns words, what she wrote, confusions and the **curriculum stage**.
  - The image is deleted right away.
  - The server TTS adapter generates audio for new words (`pending` review), and a personal pack is built.
- **S28 Dashboard: notebook review, curriculum and mix**
  - Upload from the phone camera, then a tick list of the extracted words, then a confirmed stage. Mix presets.
  - It reaches the phone at the next sync, and the new words show up as current in her next session.
- **S29 Dashboard: progress, export, delete**
  - Charts: accuracy over time (line), skills (bars), letter-pair heatmap, new words met per week, trickiest words.
  - A gentle alert after 4 days without practice.
  - Data export (JSON), "delete my family", and the "practice aid, not a diagnosis" notice.

## M3: smart practice
- **S30** Leitner boxes (1, 2, 4 and 7 days) and the level ladder in core, plus simulated learners (one who confuses M and N, a fast one, a stalled one).
- **S31** A pack generator edge function: Claude writes short sentences, distractors and picture hints from current and preview words. They're checked against the schema, the approved words and a blocklist; audio is queued; the pack waits for parent approval (with an auto-approve setting).
- **S32** The audio review screen moves into the dashboard, so a native speaker can review clips from a phone.

## M4: hardening and release
- **S33** Offline hardening:
  - flaky and slow network tests
  - storage quota and eviction (prune synced attempts, keep the snapshot)
  - big packs downloaded in batches on Wi-Fi only, with resume after an interrupted download
  - cache updates never wipe unsynced data
- **S34** Privacy, security and accessibility:
  - no secrets in the repo; access rules on every table
  - a content security policy through a meta tag (Pages can't set headers)
  - no third-party requests from the child app (check this in an e2e test)
  - an accessibility audit (axe) of both apps
  - a privacy notice for parents
  - database backups and a release checklist

## Later
Hebrew (right-to-left; `dir` is already in the language config), French, reading aloud (recordings or on-device speech recognition), and a Capacitor wrapper if it's ever needed.
