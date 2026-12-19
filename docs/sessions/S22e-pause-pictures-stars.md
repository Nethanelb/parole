# S22e: Pause, no pictures for function words, stars for effort

**Goal:** a parent can stop a game mid-round without it counting against her, words that no picture can show (mio, la, di…) leave the picture games, and stars become something she collects towards a sticker she picks.

## Why
Parents, 2026-12-19, after a week of play:
- "If we call her and she needs to stop, there is no pause." Answer times feed the pace rule (`slower-on-known`), so a break mid-round read as "slow".
- "mio, miei, mie… the pictures are very hard to understand." S22c gave ARASAAC pictograms to possessives, articles, prepositions and pronouns too: no picture can carry them.
- "I still don't see how the stars work and what they serve for." Stars were a running count (one per meet, first preview, right first try): nothing came of them, and paying for first-try answers broke the "rewards for effort" rule.

## Rules (agreed with the user, 2026-12-19; numbers are starting values)
| Rule | Value |
|---|---|
| Pause button | ⏸ in the session's top bar, next to the calm corner; opens a "In pausa" screen with one big ▶️ |
| Auto pause | the screen turns off or she leaves the app (`visibilitychange` hidden) during a round |
| While paused | audio stops; nothing can be tapped; the round's clock stops (paused time is not in `responseMs`); a `pause` / `resume` event is logged |
| Long answers | any answer over `MAX_COUNTED_MS` (60 s) stays out of the pace rule and the time records (she was away) |
| Function words | articles, prepositions, pronouns, possessives, conjunctions and a few abstract words (list in `tools/wordbank/it/pictograms.txt` marked `-`) get no picture, so they leave the picture games; they are practised by ear and by spelling (Dettato, Costruisci, sentences) |
| A star | one for every round she **finishes** (a meet card, a round won after a hint or retry, a Sfida round); none for a round she left (`Attempt.left`) |
| The jar | 10 stars fill a jar; a full jar lets her **pick one of 3 stickers** (prizes, not words) for "I miei premi" in her album |
| Her old stars | recounted by the new rule (she sees only the jar, not a total); jars full before S22e give one welcome pick, not a backlog |
| A clear | keeps her prizes; the jar count restarts from the stars that are left |

## Steps
1. Core: `Attempt.left`; stars = finished rounds; `timeCounts` (≤ 60 s) used by `pace.ts` and the progress time records; bump `PROGRESS_SHAPE`. Unit tests for each rule.
2. Runner: ⏸ button, pause overlay, auto pause, clock shift; `left: true` on the unmount save; jar on the end screen with the prize pick. Component tests.
3. Prizes: `album/prizes.ts` (jars, owed picks, 3 choices), settings `prizes` + `jarMark`; album page "I miei premi"; home shows the jar; clear keeps prizes.
4. Pictures: mark the function words `-`, `pnpm words:pictures apply`, `pnpm content:review`; a content test that no function word has a picture.
5. e2e: pause in airplane mode (offline), prize pick.

## Read first
`apps/child/src/session/SessionRunner.tsx`, `packages/core/src/progress.ts`, `packages/core/src/pace.ts`, `apps/child/src/album/`, `apps/child/src/data/settings.ts`, `apps/child/src/data/clearHistory.ts`, `tools/wordbank/it/pictograms.txt`.

## What was built
- Core: `Attempt.left`; stars = finished rounds; `MAX_COUNTED_MS`/`timeCounts` in progress and pace; `rewards.ts` (jar rules); `PROGRESS_SHAPE` 4 (snapshots rebuild, so her stars are recounted by the new rule; she only sees the jar, not the total); UI clip `scegli-adesivo`.
- App: ⏸ + "In pausa" + auto pause + break clock (calm corner too) in `SessionRunner`; `Jar` in the home and session headers; `PrizePick` from home's 🎁; "I miei premi" in the album; settings `prizes`, `jarMark`; clear keeps prizes.
- Content: `data/it/function-words.json` (`FUNCTION_WORDS`): `loadLanguage` gives them no picture; `pnpm words:pictures` never offers them and `apply` records them as none. 60 lost their pictogram (uno and sei keep theirs: numbers); 44 `syl` clips went with them.
- Tests: core star/time/jar tests, runner pause tests, data prize/clear tests, Home prize test, content function-word test, e2e `pause-prize.spec.ts` (offline).
