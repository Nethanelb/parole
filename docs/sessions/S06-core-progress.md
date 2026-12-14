# S06: Core: language helpers, attempts, progress, weighting

**Goal:** pure functions that turn the attempts log into progress. No DOM and no storage.

## Read first
- `docs/PLAN.md`, sections "Key designs → Attempts log" and "Product rules for learning" (rule 3)
- `packages/content/src/schema.ts` (types only)
- `prototype/index.html`, **only** `function weight` and `function rec`/`recW` (the weighting to port)

## Steps
1. **`core/src/types.ts`**
   - `TrackId = 'ascolto'|'lettere'|'sillabe'|'parole'|'frasi'`, plus `GameId` and `SkillId` as string unions.
   - `Attempt { id, deviceId, childId, ts, gameId, skill, itemId, role: 'surewin'|'current'|'review'|'preview'|'meet', correctFirstTry, wrongChoice?, responseMs, packVersion }`.
   - `synced` is a storage concern and stays out of core.
2. **`core/src/rng.ts`:** a seeded random generator (mulberry32) with `shuffle`, `pick` and `weightedPick`. Everything random in core takes an `Rng`.
3. **`core/src/lang.ts`:** `isVowel(ch, cfg)`, `confusableOf(letter, cfg)`, `splitColored(text, cfg)` (the segments `<ColoredWord>` uses).
4. **`core/src/progress.ts`:** `computeProgress(attempts) → Progress`:
   - `words[id]`: `{ seen, ok, ko, firstSeenTs, lastTs, meets, appearances }`
   - `skills[skill]`: `{ ok, ko, mastery }`, where mastery is first-try accuracy over the last 20 attempts
   - `pairs['M/N']`: `{ ok, ko }` (confusion)
   - `stars`: one per correct answer, one per meet, plus 1 bonus for each preview tried
   - `newWordsMet`: counts by ISO week
   - **Preview grace:** for a word's first 3 appearances as `preview`, mistakes count in `ko` but **don't** lower `mastery`.
   - It can also be updated one attempt at a time: `applyAttempt(progress, attempt)`, so the app doesn't refold everything on each answer.
5. **`core/src/adaptive.ts`:** `wordWeight(word, progress)`, ported from the prototype: `1 + (hard ? 3 : 0) + ko * 2`, where hard = a notebook word she misspelled. Add **recency decay** so that old errors count less after 3 later correct answers.
6. Tests: folding is deterministic, preview grace works, `applyAttempt` gives the same result as folding the whole log, and the weighting order is sensible.

## Done when
`pnpm check` passes with good coverage of `progress.ts`.

## Out of scope
Building sessions (S07), Leitner boxes and the level ladder (M3).
