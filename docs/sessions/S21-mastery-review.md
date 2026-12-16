# S21: Strict mastery and spaced review

**Goal:** "mastered" means she can do it unprompted on several days, not once; items come back on an expanding schedule; and an item that is right but still slow stays in practice.

## Why (research report, rules 5, 6, 7, 9)
- 80% correct didn't maintain skills in mastery studies; 100% over three separate sessions did. Practical form: correct and **unprompted in a production game** (spelling or building) on **3 separate days**, the last 3 attempts correct, at least one success after a gap of **2 days or more**, and **≥ 90%** over the last ~10 attempts. Hinted, "remembered" (S18c) and recognition-only successes never count.
- Expanding review beats uniform review at 24 h for young children: boxes at same session, 1 day, 2–3 days, 1 week, 2 weeks, 1 month; a miss drops **one box**, not to zero.
- Italian dyslexia shows as slow reading: an item right after a long pause is accurate but not automatic. Mark "accurate but slow" when its time stays well above her own median for mastered items of the same length, and keep it in rotation.
All numbers are starting values, not validated for her: constants in one place, logged, tuned later.

## What exists
`isMastered` (2 ok, no recent error), `itemLevel`, `itemNeed` (S18c, in `adaptive.ts`), `checkReady` (S18b, ≥ 80% of a step mastered), album gold (stricter, S16), `Attempt.tries`/`hinted`/`responseMs`.

## Read first
- `docs/TRACKER.md` (handoff notes S06, S16, S18b, S18c)
- `packages/core/src/progress.ts`, `adaptive.ts`, `progression.ts`, `session.ts`, `types.ts`
- `apps/child/src/album/stickers.ts`, `apps/child/src/parent-local/learning.ts`

## Steps
1. **Rules table first** with the user: which games are production (Dettato, Costruisci la parola, Treno build, later Scatole and Scrivi col dito) and which recognition; the mastery rule; the boxes; "slow".
2. **Core `mastery.ts`:** `isMasteredStrict(attempts of an item, now)` from the attempts log (days in the family's time zone, not UTC weeks); `masteredUnits` (a unit is mastered when ≥ 80% of its items are, with at least N items). Keep `itemLevel` for difficulty: levels are about how hard rounds are, mastery about when an item is done.
3. **Core `review.ts`:** a Leitner box per item derived from the log (fold, no new store); `dueItems(now)`; the session's review share draws from due items first, then need.
4. **Slow but right:** `fluency` flag in `Progress`; such items keep a place in sessions (no retirement), weight from `itemNeed`. Bump `PROGRESS_SHAPE`.
5. Album gold, the parent "Solid" list and S18b `checkReady` use strict mastery (decide in step 1 whether Sfida keeps its own rule).
6. **Simulated learners** (unit tests over 30 simulated days): a steady one, one who confuses M and N, a fast one, a stalled one. Expected: the steady one masters a unit in about a week of daily play; one day of perfect answers is never mastery; the stalled one keeps getting review.
7. Architecture doc: "Mastery and review (S21)".

## Done when
Mastery needs several days of unprompted production, review follows the boxes, slow items stay in rotation, and every rule has a unit test.
