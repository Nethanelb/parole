# S18c: Measure, then focus where she needs it (and don't reward memory)

**Goal:** the app measures how she really does on each letter and word (time, tries, errors), shows parents useful statistics, and spends practice on what she finds hard, less on what is solid. It also makes sure a right answer means she *read* it, not that she remembered the picture.

Runs after S18b (it uses S18b's levels and check rounds).

## The parents' direction (phone test, 2026-12-15)
> "Measure the time it takes to answer and how many tries, and bring useful statistics, so the app can adapt its teaching strategy: work on the letters that need more practice and less on the ones that don't."
> "You use the same words for each letter, so factor in memory. A kid makes an error and then memorises the correct answer through the pictures: that doesn't mean she learns it."

## What exists
- Every attempt stores `correctFirstTry`, `wrongChoice`, `pair` and `responseMs` (time to the first answer). Not stored: the number of tries. `wordWeight` gives recent errors more weight; time is not used anywhere.
- Example words are fixed: `exampleWord` always picks the same word per letter ("lama" for L), and games reuse the same pictures.

## Read first
- `packages/core/src/types.ts` (`Attempt`), `progress.ts`, `adaptive.ts` (`wordWeight`), `session.ts`
- `apps/child/src/session/SessionRunner.tsx` (where attempts are recorded)
- `apps/child/src/parent-local/stats.ts`, `ProgressCard.tsx`
- `apps/child/src/games/suono-lettera/round.ts` (`exampleWord`)

## Steps
1. **Measure more** (core `Attempt`, optional fields so old rows stay valid): `tries` (taps until right, or until the reveal), `hinted` (a hint was shown), `pictureShown`. Keep `responseMs`. **Time is a quiet signal only**: never shown to her, never a timer, never fewer stars (CLAUDE.md: rewards are for effort, not speed).
2. **A "need" score per letter and word** in core (pure, unit-tested): recent first-try errors, average tries, how slow she is *compared with her own usual time* (median, so a slow day doesn't count against her), and how long since she last saw it. Mastered + quick + no recent error → low need.
3. **Use it to teach:** session builder weights items by need (the confidence rules still win: sure wins first and last, never 2 previews in a row, easy word after 2 misses). Letter games pick target letters and look-alike distractors from her most confused pairs (`progress.pairs`).
4. **Against memorising pictures:**
   - Rotate example words: each letter has every eligible word starting with it, and the meet card and hints rotate through them (not always "lama").
   - A correct answer right after a miss on the *same* item (same word, same picture) counts as "remembered", not "learned": it doesn't raise mastery. Mastery needs a later right answer on a fresh round (other options, other order, ideally another session).
   - Check rounds (S18b) use words she hasn't practised for that letter and show the word **without its picture** at higher levels, so only reading gets it right.
   - Shuffle option positions every round (check no game keeps the right answer in the same place).
5. **Parent statistics** (local parent view, English): per letter and per confused pair: first-try accuracy (recent vs earlier), average tries, typical answer time and its trend, "needs practice" vs "solid" lists, and what the app will focus on next. Keep it readable: a short table and plain sentences, no scores for her.
6. Unit tests for every rule; e2e: after repeated misses on one letter, the next sessions show that letter more often, with different example words.

## Done when
The parent view shows per-letter accuracy, tries and time; sessions visibly lean towards her weak letters; and an item right only after seeing its answer doesn't count as mastered.
