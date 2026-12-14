# S11: Games: Quale parola?, Che lettera?, Costruisci la parola

**Goal:** the first 3 real games, one from each of the core tracks. Remove the demo game from the production registry.

## Read first
- `docs/sessions/_GAME-PORTING.md`
- `apps/child/src/games/types.ts`, `registry.ts`, `games/_demo/*` (the pattern to follow)

## Games
1. **`minimal-pairs`: Quale parola?** (track `ascolto`, skill `listening`, port of `minpair`)
   - Items are `relations.minimalPairs`; the target is one word of the pair, chosen by `rng`.
   - Two picture options (emoji + word). Play `word/<target>/normal` automatically.
   - Hint: "Ascolta la differenza: sole … sale", then play both slow clips with `playSequence`.
   - `allowsPreview: true`.
2. **`first-letter`: Che lettera?** (track `lettere`, skill `pair:<A>/<B>`, port of `letter`)
   - Eligible words start with a letter that has a confusable partner in the language config.
   - Two letter options, vowel/consonant coloured. The prompt is the picture plus the clip.
   - Hint: `letterHints[letter]` (e.g. "M: le labbra si chiudono 👄").
   - Records the wrong choice, so the pair-confusion stats fill in.
   - `minStage`: the stage where both letters are known.
3. **`build-syllables`: Costruisci la parola** (track `sillabe`, skill `syllables`, port of `syl`)
   - Eligible words have 2 or more syllables. The syllable tiles are shuffled; tapping one fills the next slot and plays `syllable/<s>`.
   - On a wrong order: shake, play the slow clip, then reset the slots after 1 s.
   - Add one shared `<Slots>` and one shared `<Tiles>` component to `packages/ui`; Dettato reuses them in S13.

## Done when
- `pnpm check` and `pnpm e2e` pass (3 new game specs).
- On the dev server, home shows 3 tracks with one game each.
