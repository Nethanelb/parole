# S15: New games: Il treno delle sillabe, Separa le parole

## Read first
- `docs/sessions/_GAME-PORTING.md`
- `packages/content/data/it/curriculum.json`, `sentences.json`

## Games
1. **`syllable-train`: Il treno delle sillabe** (track `sillabe`, skill `syllable-reading`)
   - This is the core of the Italian method (MA ME MI MO MU).
   - **Round type A (build):** a consonant engine 🚂 plus 5 vowel carriages. She drags or taps a carriage to hook it on; the syllable appears in colour and plays `syllable/<cv>`. A full round is the engine joined with every vowel.
   - **Round type B (read):** a syllable is shown; she picks the matching sound from 2-3 audio buttons (🔊1 🔊2).
   - Items are generated from consonants at or before her stage, with the next stage's consonant as a preview.
   - Add `clip.syllable` ids for every consonant + vowel pair up to the current stage to `requiredClips`.
   - Use tap-to-attach as the main interaction; drag is optional. Movement respects reduced motion.
2. **`split-words`: Separa le parole** (track `frasi`, skill `word-boundaries`)
   - Show a sentence with the spaces removed, e.g. "ilcanecorre". There are tappable gaps between the letters, and tapping a gap puts a space in.
   - "Fatto" checks the answer: right gives the coloured sentence plus its clip; wrong gives a hint showing the first correct gap.
   - Goes after typical Italian errors: articles run together ("lamico" → "l'amico" comes later; for now only sentences without apostrophes).
   - Eligible sentences have 2-5 words, all at or before her stage.
   - The pure logic in `round.ts` covers inserting, removing and checking gaps, with tests.

## Done when
`pnpm check` and `pnpm e2e` pass, with 13 games in total.
