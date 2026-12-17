# S19c: Problem reports and the event log

**Goal:** she starts using Parole this week, and everything is logged so the parents can tell Claude what went wrong and Claude can see how she is doing. Reports reach Claude privately even though the repo is public.

Decided with the parents (2026-12-17): the S19b checklist continues in the background, so new work isn't blocked on it. Reports go to **public GitHub issues whose body is encrypted** (option 2): the app holds a public key and can only lock; the private key lives in a git-ignored `.env` on the PC. Voice: the phone keyboard's mic (Gboard, Wispr Flow): no speech service in the app.

## Read first
- `docs/TRACKER.md` (handoff notes)
- `apps/child/src/data/db.ts`, `apps/child/src/parent-local/ParentView.tsx`, `apps/child/src/session/PlayScreen.tsx`

## Steps
1. `packages/sealed` (`@parole/sealed`, depends on nothing): `generateKeys`, `seal(text, publicJwk)`, `unseal(sealed, privateJwk)`. ECDH P-256 with a fresh key per report → AES-GCM 256, the text deflate-compressed, base64url with the prefix `PAROLE1.`. Plain WebCrypto, so the same code runs on the phone and in Node.
2. Child data: Dexie v2 adds `events` (`++id, ts`, kept to the newest 3,000; pruning never touches attempts) and `reports` (`++id, ts`). Repos `eventsRepo`, `reportsRepo`.
3. Event log (`src/log/`): app start, screen changes, session start and end, calm corner, sound failures, app errors and `[parole]` warnings, online and offline, update ready. Answers are already in the attempts log, and a report merges both into one timeline.
4. Parent area, a "🐞 Report a problem" card first: pick one of her last rounds (or "something else"), describe it (type or dictate), save. Saved reports queue on the phone (offline is fine) with **Send** (opens a prefilled GitHub issue: title without data, body = the sealed text) and **Copy** (the sealed text, to paste anywhere). A "📨 Send this week's summary" button builds a report of her week: rounds per day, first-try rate per game, wrong picks, calm-corner use, sound failures.
5. `tools/report-reader` (not `tools/reports`: a local git exclude hides any `reports/` folder): `pnpm reports:keys` (makes the key pair: public key → `apps/child/src/report/publicKey.json`, private key → `tools/report-reader/.env`), `pnpm reports` (lists open `parole-report` issues with `gh` and prints them unsealed), `pnpm reports --paste` (unseals text from stdin).
6. Tests: seal round trip and tamper, events pruning keeps attempts, report text, the card; e2e: save a report offline, Send needs a connection and opens a sealed issue.
7. Docs: README (parents: how to report; dev: `pnpm reports`), architecture, tracker protocol (start each session with `pnpm reports`).

## Done when
A parent can report a problem from the phone (offline queue, send when online), `pnpm reports` shows it readable on the PC, and nothing readable about her is public.
