# S22g: Her Verifica opens new letters, games open one at a time, the class ticks set the pace

**Goal:** she moves on because she showed she knows it (a short test she does with a parent), new games arrive one at a time with their demo, level 1 has more than one game, and the parents' ticks say where school is rather than opening games.

## Why
Parents, 2026-12-19:
- "There is no real test: say the word or letters and have her type it to see her score. If she scores well, we unlock more words and levels."
- "Adding words and letters in the parent view shouldn't necessarily unlock more games but should show the pace the app is moving at."
- "Level 1 had only one game, and adding consonants opened about 5 new games at once, some she understands and some she doesn't."
Today each game opens at a fixed class stage (`minStage`): at the vowels only Il suono della lettera; ticking M P L opens six at once.

## Rules (agreed with the user, 2026-12-19; numbers are starting values)
| Rule | Value |
|---|---|
| Verifica | about 10 items she has learned + 2–3 from her next step; the app says a letter or word, she types it (Dettato tiles); no hints, no red, one try each, then "ok, avanti" |
| Who starts it | a parent from the parent area (with her), or the app suggests it once a week on home |
| What she sees | an effort sticker; never a score |
| What parents see | the score, the items missed, the date |
| Pass | ≥ 8 of 10 on the learned items: her next letters / unit open (her own step moves, up to the class's) |
| Class ticks | where school is: the parent card shows "school at X, she is at Y, about N weeks apart at this pace"; ticks still pick the current words and previews (notebook-driven), but no longer open games |
| New games | one at a time, at her own step: the next game opens after 2 good sessions of the newest one, and starts with its demo |
| Level 1 (vowels) | Il suono della lettera, Batti le sillabe (listening, pictures only), a new "La prima vocale" (she hears *ape*, taps A) |
| Sfida | keeps moving each game's difficulty (S22d); the Verifica moves letters and units |

## Steps
1. Rules table check with the user (the Sfida/Verifica split, the "N weeks" estimate).
2. Core: Verifica builder and scoring; her own step from passed Verifiche; game opening order ("one at a time"); unit tests.
3. App: Verifica screen (Dettato tiles), parent start + weekly suggestion, results in the parent view; game opening from her step; parent pace line.
4. Game "La prima vocale"; Batti le sillabe at the vowels (pictures only, no written word).
5. e2e: a Verifica offline, a pass opening the next letters; games appear one at a time.

## Read first
`apps/child/src/games/registry.ts`, `packages/core/src/ladder.ts`, `packages/core/src/plan.ts`, `packages/core/src/progression.ts`, `apps/child/src/games/dettato/`, `apps/child/src/parent-local/UnitsCard.tsx`, `apps/child/src/screens/levelProgress.ts`.
