# S31: Parent dashboard shell, login, keep-alive

**Goal:** `apps/parent` becomes a real app: two parents per family log in, pair a phone, and change the settings that used to live only on the phone.

## Read first
- `docs/TRACKER.md` (handoff notes S16, S28–S30)
- `apps/parent/src/` (placeholder), `apps/child/src/parent-local/` (cards to bring over: stage/units, mix, letters, notebook words)
- `apps/child/src/i18n/en.json` (parent strings to reuse)

## Steps
1. Supabase auth with magic links; invite the second parent; English UI through i18n files.
2. Pairing: create a code, show it big, list paired devices, unpair.
3. Settings that sync to the phone: school units (S20 card), practice mix, letter case. The phone's local parent area stays as the offline fallback; the last write wins, with the time shown.
4. "Practice aid, not a diagnosis" notice and the privacy notice link on every page.
5. `keepalive.yml`: a scheduled workflow pings the project every 3 days (free tier pauses after a week).
6. Playwright tests against a local Supabase (login with a test user, pair, change the mix).

## Done when
Both parents can log in, pair her phone, and a mix change reaches the phone at its next sync.
