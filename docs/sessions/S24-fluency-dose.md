# S24: Fluency, daily dose, and every game reads and spells

**Goal:** parents see how often and how long she practises and whether she is getting quicker; every game links sounds and letters in both directions; the parent area reports observations, never labels.

## Why (research report, rules 1, 3, 9, 19)
- Short daily sessions are the main lever: about 6 rounds, aiming at **5 days a week, 10–15 minutes**. Count practice time and show it to parents, never to her.
- Speed is the lasting Italian dyslexia marker: latency trends on syllables and letters matter more than accuracy once she is accurate. Never a visible clock.
- Every game links sound to letters (read it, and build or spell it); no oral-only phonology rounds. Phonological games keep letters on screen.
- The dashboard reports observations over time, never "dyslexia"; diagnosis is only possible from the end of classe seconda.

## Read first
- `docs/TRACKER.md` (handoff notes S16, S18c, S21)
- `apps/child/src/parent-local/stats.ts`, `learning.ts`, `ProgressCard.tsx`, `LearningCard.tsx`
- `apps/child/src/games/*/index.ts` (one line per game: what it shows and asks)

## Steps
1. **Game audit:** a table in `docs/architecture.md` (game → shows letters? reads? builds/spells? production or recognition, for S21). Batti le sillabe, Fai rima, Quale parola and Il robot parla are the ones to check. Small fixes here (show the written word with the answer); bigger ones go to follow-ups.
2. **Dose:** days played per week, minutes per day (from attempt gaps, as S16), and a gentle line for parents ("4 of 5 days this week"). Nothing for her beyond the usual stars.
3. **Fluency:** per letter and syllable, her typical time this week vs earlier weeks ("getting quicker" / "steady"), for items she already gets right; uses S21's `fluency` flag.
4. **Wording:** review every parent string against rule 19; add the note that diagnosis is only possible from the end of classe seconda, next to "practice aid, not a diagnosis".
5. Optional, if the user wants it: process praise clips ("Hai ascoltato ogni suono") for the end screen, generated and listened to by the parents.
6. Unit tests for the stats; component tests for the cards.

## Done when
Parents see dose and fluency trends in plain words, every game shows letters, and no parent text labels her.
