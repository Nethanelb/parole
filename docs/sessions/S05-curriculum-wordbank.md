# S05: Curriculum map and word bank to about 150 words

**Goal:** an Italian first-grade curriculum map. Every word gets a stage worked out automatically, and the bank grows to about 150 words, so there are always current and *preview* words.

## Read first
- `packages/content/src/schema.ts`, `docs/content-guide.md`
- `docs/PLAN.md`, section "Product rules for learning" (rule 2)

## Steps
1. **`data/it/curriculum.json`**: stages in this order. Each stage adds letters or patterns, and the stages build on each other.
   1. `vowels`: A E I O U
   2. `m-p-l`: M, P, L
   3. `s-t-n`: S, T, N
   4. `r-d-f-v-b`: R, D, F, V, B
   5. `c-g-hard`: CA CO CU, GA GO GU
   6. `c-g-soft`: CE CI, GE GI
   7. `ch-gh`: CHE CHI, GHE GHI
   8. `z-q`: Z, QU
   9. `doubles`: double consonants
   10. `gn-gl-sc`: GN, GLI, SCE/SCI
   11. `clusters`: consonant clusters (BR, TR, ST, …)
   12. `sentences`: short sentences
2. **`src/stage.ts`:** `computeStage(word, curriculum)` returns the first stage at which every letter and pattern in the word has been taught. The validator checks that each word's `stage` equals the computed one. Write the computed value into the JSON with a script: `pnpm content:stages`.
3. **Grow the bank to about 150 words.**
   - Words must be concrete, picturable, child-friendly and easy to sound out, with an emoji and correct syllables.
   - **At least 10 words per stage from 2 to 11.**
   - Every new word gets `reviewed: false`.
   - Add minimal pairs, rhyme groups and sentences across the stages too: at least 2 sentences per stage from 4 on, built only from words at or before that stage.
4. **Teacher review file.** `pnpm content:review` generates `docs/review/word-bank-it.md`: a table by stage (word, syllables, emoji, reviewed). The parents share it with a teacher.
5. **Validator additions:**
   - the stage matches the computed stage
   - every stage from 2 to 11 has at least 10 words
   - every sentence's words are at or before the sentence's stage
6. Tests for `computeStage` with tricky cases: "chiave" (CH), "gnomo" (GN), "palla" (doubles), "ciao" (soft C), "quadro" (QU plus a cluster).

## Done when
- `pnpm check` passes.
- `docs/review/word-bank-it.md` exists.
- TRACKER: tick "A teacher checks the word bank" as *ready to send*.

## Out of scope
Audio, and any game logic.
