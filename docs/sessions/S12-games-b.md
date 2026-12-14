# S12: Games: Fai rima, Batti le sillabe, b d p q

## Read first
- `docs/sessions/_GAME-PORTING.md`
- `apps/child/src/games/minimal-pairs/*` (the pattern)

## Games
1. **`rhyme`: Fai rima** (track `ascolto`, skill `rhyme`, port of `rhyme`)
   - Items are words in `rhymeGroups`. The answer is a word from the same group; the 2 distractors come from other groups.
   - Show the target's picture and word. Options are pictures with words.
   - When it's right, reveal "rana — lana" and play both clips.
2. **`count-syllables`: Batti le sillabe** (track `ascolto`, skill `syllable-count`, port of `count`)
   - Options 1-4. Hint: the syllables separated by "·", with the `syl` clip.
   - Add a 👏 clap animation per syllable on reveal; skip it with reduced motion.
3. **`bdpq`: b d p q** (track `lettere`, skill `mirror-letters`, port of `bdpq`)
   - Items are generated: 8 rounds that alternate `see` (a big letter: find the same one) and `hear` (play `letter/<x>/name`: pick it).
   - Hint and reveal use `shapeHints` (e.g. "b: asta a sinistra, pancia a destra").
   - This game doesn't use words, so `eligible` returns letter items. Teach the session builder about non-word items by giving `GameDef` an `itemsFrom: 'words'|'custom'` field, and **update core with tests**.

## Done when
`pnpm check` and `pnpm e2e` pass, with 6 games in total.
