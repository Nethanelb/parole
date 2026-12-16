# S30: Client sync in the child app

**Goal:** the phone syncs on its own when online and never loses or doubles an attempt.

## Read first
- `docs/TRACKER.md` (handoff notes S08, S29)
- `apps/child/src/data/` (`db.ts`, `attemptsRepo`, `settings.ts`, `index.ts`)
- `apps/child/src/parent-local/DeviceCard.tsx`

## Steps
1. Dexie upgrade: `synced` flag (or a sync cursor) on attempts; the device token in settings. Migration test from the current version.
2. A sync service (`src/sync/`, the only module that talks to the network apart from the audio download): runs on app open, on the `online` event and through periodic background sync where Android allows it. Sends unsynced attempts in batches; marks them sent **only after** the server confirms. Pulls settings, school units and packs.
3. Pairing screen in the parent area (enter the 6-digit code); unpair.
4. Parent-only sync status in "📱 This device" (last sync, waiting answers). Nothing shown to her.
5. Pruning and cache updates never touch unsynced rows (CLAUDE.md offline rule): test it.
6. Tests: an offline session then one upload exactly once; an interrupted upload; a duplicate response; e2e with a mocked `/sync` (Playwright route) in airplane mode then online.
7. Privacy check: still no third-party requests from the child app.

## Done when
Attempts from an offline week reach the server exactly once, and the sync tests pass.
