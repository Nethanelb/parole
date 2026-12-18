# S22d: Each game its own pace (good sessions move it up, weak ones pause it)

**Goal:** her bars move from her first day, each game moves up when she plays it well (about 5–6 good sessions), a game she finds hard waits, and earlier steps keep coming back at a harder level.

## Why
Parents, 2026-12-18: she plays well and has 130 stars, but the bars don't move. Cause: since S21 a bar counted only *strictly* mastered items (right on 3 separate days with a 2-day gap), and since S22 the Sfida also waited for every ticked class unit to be strictly mastered (gap 0). In her first one or two weeks nothing could move.

## Rules (agreed with the user, 2026-12-18; numbers are starting values)
| Rule | Value |
|---|---|
| Good session (one game, ≥ 3 scored answers, not a Sfida) | ≥ 80% right first try |
| Great session | ≥ 95% |
| Sfida comes after | 5 good sessions at the game's step, or 4 great ones in a row |
| …and when | ≥ 80% of the step's items are **secure** (2 right, no recent miss) |
| Her bar | one part per good session (⅕, or ¼ on a great run); waits at 90% until the items are secure; never goes back on her screen |
| Pause | her last 2 sessions of the game each under 60%: no new items, rounds one level easier, no Sfida, until a session that isn't weak |
| Who moves | **each game on its own**: a passed Sfida moves only that game (`gameSteps`), at most 1 step past the class; the old shared `unlocked` step still counts for every game |
| Which games are open | the furthest step any game reached; a game opened that way plays at its first open step |
| Review | earlier steps' items she has played come back in the review share even if always right (drawn by need, so the longest unseen first; due items still first) |
| Harder review | a review (or a custom game's current) round of an earlier step, with no recent miss, plays one level up per step behind, up to 3 (more choices, lower case, no picture in a Sfida) |
| Strict mastery | unchanged for album gold, "Solid", units, the gap and consolidation; it no longer gates the Sfida |

"Her class" = the units the parents tick in "What has her class done?" (later from notebook photos, S32/S33). It is only a guard rail: a game goes at most one step past it.

## What was built
- Core `ladder.ts`: `gameSessions`, `gamePaused`, `gameLadder` (good / needed / secure / paused / ready / bar), `gamePosition`, `stepSince`, `furthestPosition`; `progression.ts`: `stepsBehind`, `roundLevel`; `buildSession` review pool widened.
- App: setting `gameSteps` (reset by a full clear and "Set her back"); `getPositions` returns `play`, `game(id)`, `since(id)`; `getLearningPlan` returns `sessions`; registry `stepForGame`; `levelInfo` per game; PlayScreen per-game Sfida, pause, `behind`; SessionRunner `roundLevel`; parent "📈 Next level" shows each game's step, good sessions, secure items, paused/held.
- Tests: `ladder.test.ts`, `levelProgress.test.ts`, session review test, card test; e2e `levels`, `progression` updated.

## Not done (follow-ups)
- Keeping the early games appealing once they're easy for her (asked mid-session): see the tracker's Follow-ups.
- Tune the numbers from her log once reports come in.
