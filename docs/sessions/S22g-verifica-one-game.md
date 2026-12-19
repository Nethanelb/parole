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
| Verifica | about 10 items she has learned (letters and words of her step first, then earlier ones; repeats when she has fewer) + 2 from her next step; the app says a letter or word, she types it (Dettato tiles); no hints, no red, one try each, then "ok, avanti" |
| Who starts it | a parent from the parent area (with her), or the app suggests it on home when 7+ days have passed since the last one |
| What she sees | an effort sticker; never a score |
| What parents see | the score, the items missed, the date |
| Pass | ≥ 8 of 10 on the learned items: her own step moves one step. **No cap at the class** (user, step 1: "if she can progress past the class, why not") |
| Her own step | moves only by a passed Verifica (a parent can set it back). On her phone it starts where her games play today. The class ticks no longer move it |
| Class ticks | where school is: the parent card shows "school at X, she is at Y, about N weeks apart at this pace"; ticks still pick the current words and previews (notebook-driven) but no longer open games |
| N weeks | steps she moved by Verifica in the last 4 weeks → steps per week; until she has passed 2, "not enough Verifiche yet" |
| Sfida | makes **one game harder** at her letters (its level 1 → 2 → 3: more choices, lower case, no picture); it no longer opens letters. At level 3 there is no more Sfida |
| Game kinds | **listening games** (Batti le sillabe, Fai rima, Il robot parla, Quale parola, La prima vocale) never need her to read: they play any picture word (the class's words and notebook words first; at the vowels the first easy words). **Reading/writing games** use only the letters of her own step (`minStage` = the first step where the game has what she needs) |
| Opening order | one order, easy to hard: Il suono della lettera → La prima vocale → Batti le sillabe → Il robot parla → Fai rima → Quale parola → Il treno → Costruisci → Dettato → Che lettera → b d p q → Leggi e trova → Separa → Una o due. The next game opens after 2 good sessions of the newest one, and starts with its demo; a game with nothing she can do yet is skipped and opens later |
| Her phone now | games with at least 1 good session stay open; the others close and come back one at a time |
| Level 1 (vowels) | Il suono della lettera, La prima vocale (she hears *ape*, taps A), Batti le sillabe (listening, pictures only) |

## Steps
1. Rules table check with the user (the Sfida/Verifica split, the "N weeks" estimate).
2. Core: Verifica builder and scoring; her own step from passed Verifiche; game opening order ("one at a time"); unit tests.
3. App: Verifica screen (Dettato tiles), parent start + weekly suggestion, results in the parent view; game opening from her step; parent pace line.
4. Game "La prima vocale"; Batti le sillabe at the vowels (pictures only, no written word).
5. e2e: a Verifica offline, a pass opening the next letters; games appear one at a time.

## Read first
`apps/child/src/games/registry.ts`, `packages/core/src/ladder.ts`, `packages/core/src/plan.ts`, `packages/core/src/progression.ts`, `apps/child/src/games/dettato/`, `apps/child/src/parent-local/UnitsCard.tsx`, `apps/child/src/screens/levelProgress.ts`.
