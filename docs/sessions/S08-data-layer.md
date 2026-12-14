# S08: Child data layer (Dexie)

**Goal:** durable local storage in the child app. Answers are never lost, and progress loads instantly.

## Read first
- `core/src/types.ts`, `core/src/progress.ts`
- `docs/adr/0003-attempts-log-source-of-truth.md`

## Steps
1. `apps/child/src/data/db.ts`, Dexie database `parole`, version 1:
   - `attempts`: `&id, ts, synced, itemId` (the core `Attempt` plus `synced: 0|1`)
   - `progress`: a single row `{ key: 'snapshot', progress, lastAttemptTs }`, a cache of `computeProgress`
   - `settings`: key/value (`childId`, `deviceId`, `position`, `mix`, `album`, `parentPin?`)
   - `localWords`: notebook words typed by parents (S16) as content `Word` objects with `source: 'notebook'`
   - `missingClips`: `&clipId, count, lastTs`
2. **Repositories** (`src/data/*.ts`); nothing outside `data/` touches Dexie.
   - `attemptsRepo.add(attempt)`: one transaction that writes the attempt **and** updates the snapshot with `applyAttempt`. It resolves only after the write commits.
   - `progressRepo.get()`: loads the snapshot. If it's missing or behind the log, rebuild it from attempts.
   - `settingsRepo` (typed getters and setters with defaults).
   - `deviceId` and `childId` are created once (`crypto.randomUUID()`).
3. **`src/data/persist.ts`:** call `navigator.storage.persist()` on first run and keep the result in settings; the S16 parent view shows it.
4. **`src/data/pack.ts`:** `getActivePack()` = the base pack from `@parole/content`, plus `localWords`. Notebook words override base words with the same id.
5. Tests with `fake-indexeddb` in Vitest:
   - the attempt and the snapshot are written atomically
   - the snapshot rebuilds after it's deleted
   - 1,000 attempts load quickly
   - a schema upgrade keeps the data (write a dummy v2 migration in a test only)

## Done when
`pnpm check` passes. Add a data section to `docs/architecture.md`.

## Out of scope
Sync (M2), and pruning the log (M4).
