# How to build one game (shared by S11 to S15 and S20 to S22)

Every game session follows this checklist for each game. Read it once per session.

## Files per game: `apps/child/src/games/<gameId>/`
- `round.ts`: `eligible(items)` and `buildRound(item, ctx)`. **Pure**; use `ctx.rng` and never `Math.random`.
- `round.test.ts`: the right answer is always among the options; there are no duplicate options; the options are seeded and deterministic; edge cases.
- `View.tsx`: renders the round from shared `ui` components only (`<Option>`, `<TapButton>`, `<ColoredWord>`). Each round has "🔊 Ascolta" and "🐢 Piano" buttons.
- `index.ts`: the `ChildGame` definition (`id`, `track`, `skill`, `minStage`, `allowsPreview`, `titleKey`, `icon`).
- `apps/child/e2e/games/<gameId>.spec.ts`: offline, play a full session to the end screen. **It must also answer one round wrong first, check that a hint appears and that there is no ✗ or red, then answer correctly.**

## Rules
- Text goes in `i18n/it.json` under `games.<gameId>.*`: title, subtitle, prompt and hints.
- Audio comes only through clip ids (`core/src/clips.ts`). If a clip kind is new, add it to `requiredClips`.
- Register the game in `registry.ts`.
- **Porting from the prototype:** read only that game's function in `prototype/index.html` (search for `<name>(x){` inside `const GAMES`). Keep the behaviour, but move the logic into `round.ts` and the drawing into `View.tsx`.
- Note the skill key it writes. The prototype's skill keys were `Listening`, `Rhyme`, `SyllableCount`, `Letters`, `Vowels`, `Syllables`, `Dictation`, `Doubles`, `Reading`, and pair keys like `M/N`. Use lowercase kebab-case ids in the new code and list them in `core/src/types.ts`.
