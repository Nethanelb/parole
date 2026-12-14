# S07: Core: session builder (mix and confidence rules)

**Goal:** `buildSession()` puts the learning rules into code: a 50/30/20 mix of current, review and preview items, a meet round first for preview words, and sessions that start and end on a win.

## Read first
- `docs/PLAN.md`, section "Product rules for learning" (all 3 rules)
- `core/src/progress.ts`, `core/src/adaptive.ts`, `core/src/rng.ts`

## Steps
1. **`core/src/curriculum.ts`:** `CurriculumPosition { stageId, setBy: 'parent'|'notebook'|'auto', ts }`. From it:
   - `currentWords(pack, pos)` = words at the current stage, plus notebook words.
   - `previewWords(pack, pos)` = words from the next 1-2 stages.
   - `reviewWords(pack, progress)` = earlier words that are hard or have errors, weighted by `wordWeight`.
2. **`core/src/session.ts`:** `buildSession(input) → PlannedRound[]`.
   - Input: `{ pack, progress, position, mix = {current:.5, review:.3, preview:.2}, length = 6, game?: GameDef, rng, lastSessionStruggled: boolean }`.
   - `PlannedRound { itemId, role, gameId }`. `GameDef` is a minimal interface (`id`, `eligible(items)`, `allowsPreview`) defined here, so core doesn't depend on the games.
   - **Rules, one tested function each:**
     - Round 1, and the last round, are `surewin` (mastered words; fall back to the easiest current word).
     - **A preview word she hasn't met yet** is planned as `meet`, followed by the same word in an easy game (`allowsPreview`).
     - Never 2 `preview` or `meet` rounds in a row.
     - `lastSessionStruggled` halves the preview share.
     - Hit the mix ±1 item; if one pool is empty, give its share to current.
     - Only items the game marks as eligible, and no duplicate items in a session.
3. **`core/src/adjust.ts`:** `adjustAfterMiss(plan, index, missStreak, progress)`. At 2 misses in a row, replace the next planned round with an easy known word. Returns the new plan and `offerCalm: missStreak >= 3`.
4. **Simulated tests**
   - 200 seeded sessions keep to the mix within tolerance.
   - Every session begins and ends with `surewin`.
   - A brand-new learner (no progress) still gets a valid session.
   - A struggling learner gets fewer previews.

## Done when
`pnpm check` passes. Add a short "How sessions are built" section to `docs/architecture.md`.

## Out of scope
UI, storage, Leitner boxes.
