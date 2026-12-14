# S10: Game framework, session runner, home, calm corner, meet round

**Goal:** the machinery every game plugs into, proven with one demo game.

## Read first
- `docs/PLAN.md`, sections "Games: proposed set" (tracks) and "Key designs → Game interface"
- `core/src/session.ts`, `core/src/adjust.ts`, `apps/child/src/data/*`, `apps/child/src/audio/player.ts`
- `prototype/index.html`, **only** `function win`, `function lose`, `function choice`, `function finish` and the `/* calm corner */` block

## Steps
1. **`apps/child/src/games/types.ts`**
   - `ChildGame<R> extends GameDef` (from core), adding `track`, `skill`, `minStage`, `titleKey`, `icon`, `buildRound(item, ctx): R` (pure) and `View`.
   - `View` props: `{ round, onAnswer(choiceId): 'correct'|'retry', playClip }`.
   - A `Round` carries `correctId`, `clipIds` and `hintKey` so the runner can handle them the same way for every game.
2. **`src/games/registry.ts`:** a list of games and `gamesForTrack(track, position)`, which hides games whose `minStage` is later than her current stage.
3. **`src/session/SessionRunner.tsx`**
   - Calls `buildSession` and renders each round's game `View`. The progress dots come from the prototype.
   - **Correct answer:** a star with a pop animation, the word revealed with `<ColoredWord>`, its clip plays, and the next round starts after a short pause (about 1.8 s).
   - **Wrong answer:** a gentle shake, a hint from i18n, the slow clip, and a retry. Only the first try counts. Never red and never an ✗.
   - Records each `Attempt` through `attemptsRepo.add` **before** moving on. Records `responseMs`.
   - Uses `adjustAfterMiss`. At 3 misses in a row, offers "Facciamo una pausa?" → calm.
   - End screen: "Bravissima!", the stars earned this session, and "Ancora!" / "Menu".
4. **`src/session/MeetRound.tsx`:** big emoji, `<ColoredWord>` split into syllables, tap a syllable to hear it, tap the word for normal and then slow, and an "Ho capito! ⭐" button. Nothing can be answered wrong. Records an attempt with `role: 'meet'`.
5. **`src/calm/Calm.tsx`:** port the breathing circle (in for 4 s, out for 6 s, 3 times) with the clips `ui/inspira`, `ui/espira`, `ui/bravissima-calma`. Reached from the home screen and with one tap from inside a game.
6. **Home** (`src/app/Home.tsx`): sections per track with a game button each (icon, title and subtitle, as in the prototype), a stars pill, the breathing button, and a small "Per mamma e papà" link to `#/parent` (S16 adds the gate). Empty tracks are hidden.
7. **Demo game** `games/_demo/` (track `ascolto`): pick one of two emoji. Register it **only in dev and test builds**.
8. **e2e:** play a whole demo session offline and check the end screen. Check that the attempts in IndexedDB equal the rounds plus meets.

## Done when
`pnpm check` and `pnpm e2e` pass. `docs/architecture.md` gains a short "Adding a game" checklist.

## Out of scope
Real games (S11 on), the album (S16).
