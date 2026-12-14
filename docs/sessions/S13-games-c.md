# S13: Games: Dettato magico, Una o due?, Leggi e trova

## Read first
- `docs/sessions/_GAME-PORTING.md`
- `apps/child/src/games/build-syllables/*` (it uses `<Slots>` and `<Tiles>`)

## Games
1. **`dictation`: Dettato magico** (track `parole`, skill `dictation`, port of `dict`)
   - Eligible words have 8 letters or fewer. Tiles = the word's letters plus up to 2 distractors, taken from the **confusable partners** of letters in the word (from the language config) and then padded at random.
   - Tiles are vowel/consonant coloured. Add an ⌫ undo button.
   - A wrong attempt records the wrong spelling as `wrongChoice` (e.g. "nano" for "mano"), which feeds the confusion stats.
2. **`doubles`: Una o due?** (track `parole`, skill `doubles`, port of `doubles`)
   - Items are `relations.doubles`. Two written options, `correct` and `wrong`, coloured with `<ColoredWord>`.
   - Hint: "Senti la lettera due volte?", then play the slow clip.
   - `minStage: 'doubles'`.
3. **`read-sentence`: Leggi e trova** (track `frasi`, skill `reading`, port of `read`)
   - The sentence is shown with alternating word colours (port `altWords`) and **no automatic audio**; the 🔊 button is the helper.
   - Three picture options: the right emoji plus 2 from other sentences.
   - Eligible sentences have all their `wordIds` at or before her current stage.

## Done when
`pnpm check` and `pnpm e2e` pass. All 9 ported games work (the vowel game is replaced in S14).
