# S14: New games: Il suono della lettera, Il robot parla

## Read first
- `docs/sessions/_GAME-PORTING.md`
- `docs/PLAN.md`, section "Games: proposed set"
- `packages/content/data/it/letters.json`, `apps/child/src/audio/player.ts` (`playSequence`)

## Games
1. **`letter-sound`: Il suono della lettera** (track `lettere`, skill `letter-sound`)
   - Play `letter/<x>/sound` (the **sound** /m/, never the name "emme"). Show 3 letter options: the target, its confusable partner when there is one, and a letter she already knows from her stage.
   - Covers vowels too, so it **replaces** the prototype's "La vocale giusta".
   - Only letters at or before her stage, so the preview letter for the next stage appears through `meet`.
   - Content: make sure `letters.json` has `kind: 'sound'` entries with IPA for every letter up to the `clusters` stage. Add `requiredClips` support.
2. **`blending`: Il robot parla** (track `ascolto`, skill `blending`)
   - A friendly robot 🤖 "says" a word sound by sound: `playSequence(letter sound clips, 350 ms gap)`. She picks the picture from 3.
   - **Eligible words:** 2-5 letters, made only of letters that map one-to-one to a sound (no c/g before e/i, no h, gn, gl, sc, qu or double letters). Put this filter in `core/src/lang.ts` as `isSimplyDecodable(word, cfg)`, with tests.
   - Hint: play the sounds again more slowly (600 ms gap), then the slow word.
   - `allowsPreview: true`.

## Done when
`pnpm check` and `pnpm e2e` pass. Home's `lettere` track no longer shows a vowel game.
