# S23b: Reports straight from her phone (the report inbox)

**Goal:** a parent reports a problem from the phone, even mid-game, and it reaches Claude with no other step: no GitHub sign-in, no pasting. Brought forward from M2 on 2026-12-20, because the S19c "Send" (a prefilled GitHub issue) never delivered a report: it marked a report sent as soon as GitHub's page opened, filed or not.

Decided with the parents (2026-12-20): a slim part of the M2 backend now (Supabase, EU, project `llybtcdfvlkunfgvefjs`); the server holds the private key and opens reports for a reader token, so a cloud session can read them; in play, a faint 🐞 held for 3 seconds.

## Steps (done in this session)
1. `supabase/migrations/…_reports.sql`: `reports` (uid unique, kind, saved_at, sealed ≤ 200,000 characters, read_at), RLS on with no policies.
2. `tools/report-server`: `report-submit` and `reports-read` as tested `Request → Response` code, a PostgREST store over `fetch`, esbuild bundles for Deno, `pnpm reports:deploy` (migrations through the Management API, secrets and functions through `npx supabase`).
3. Child app: `report/upload.ts` sends waiting reports on start-up, `online`, save and "Send now"; rows say "sent … ✓" or "waiting to send"; the old GitHub Send is gone (Copy stays). Old rows that Send only marked go again.
4. In play: `HoldBug` (3 s hold, keyboard too) pauses and opens `PlayReport` about the round on screen.
5. `pnpm reports` reads the inbox (`--all`, `--done 3,4`); `--github` and `--paste` keep the old ways.
6. Tests: inbox handlers, store, bundles run with a stand-in Deno, upload, card, 🐞 and form; e2e: offline save then auto-send, report from the game screen.

## Left for the parents (once, on the PC)
See the tracker's "Waiting on the parents": run `pnpm reports:deploy --key-from-env --reader-token`, then save the reader token as a network secret of the `parole` cloud environment.

## Done when
A report saved on her phone shows "sent ✓" and `pnpm reports` (on the PC or in a cloud session) prints it.
