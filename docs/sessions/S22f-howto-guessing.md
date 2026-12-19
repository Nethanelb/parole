# S22f: Every game shows how to play, guessing moves her on, Fai rima by ear

**Goal:** she always knows what a game wants before she plays it, the app notices when she is tapping at random and moves her to a game she can do, and Fai rima becomes a listening game she can understand.

## Why
Parents, 2026-12-19:
- "There needs to be a guided instruction on how to play a game, and if she's not doing it well the instruction should kick in again." Only Batti le sillabe has a demo (`HowTo`).
- "The rhyming game is not well explained … she messes it up all the time, so she's not really playing. Move her to another game at her level if she starts a pattern of guessing." Fai rima shows the written word and asks "Chi fa rima con …?", which she can't read yet; retries let her tap until she finds it.

## Rules (agreed with the user, 2026-12-19; numbers are starting values)
| Rule | Value |
|---|---|
| A demo for every game | a hand plays the first round with sound; nothing to read (memory: the child sees what she hears) |
| When the demo plays | her first session of the game; after 7+ days without it; when she struggles (below); ❓ in the top bar replays it any time |
| Signs of guessing | 3 of her last 4 rounds needed 2+ tries, **or** 2 taps before the prompt finished playing |
| First time in a session | the demo plays again |
| If it goes on | the game ends on an easy win, then a game at her level is offered ("Ora giochiamo a …", spoken); the game rests for the day; the parent view says "not ready yet" with the date |
| Rested game | comes back the next day one level easier (as the ladder's pause) |
| Fai rima | listening only: pictures, no written words; both words spoken; 2 choices at first, 3 from level 2; the demo shows the matching endings; opens later (after Batti le sillabe has had good sessions) |

## Steps
1. Core: `guessing(rounds)` (tries, taps before the prompt ended) and the rest rule; unit tests.
2. Runner: early taps (prompt still playing), demo replay, early end + next game offer; `rested` setting per game and day.
3. A `HowTo` for each game (shared hand animation in `games/shared`), registry test: every game has one.
4. Fai rima: listening view, 2 choices at level 1, new opening rule.
5. Parent card: "not ready yet". e2e: a demo offline, guessing hands over to another game.

## Read first
`apps/child/src/session/SessionRunner.tsx`, `apps/child/src/session/PlayScreen.tsx`, `apps/child/src/games/batti-sillabe/HowTo.tsx`, `apps/child/src/games/types.ts`, `apps/child/src/games/fai-rima/`, `packages/core/src/ladder.ts`.
