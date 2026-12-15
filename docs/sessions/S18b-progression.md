# S18b: Progression: sessions get harder as she gets better

**Goal:** when she answers well, the next session is not "basically the same exercise" (parent feedback after testing S18 on the phone, 2026-12-15). Difficulty rises step by step with her results, and falls back gently after mistakes.

## Why it happens now
- Sessions draw only from her **class stage** (set by the parents), and nothing moves her on automatically (`position.setBy: 'auto'` exists but nothing sets it).
- Mastered words get a lower weight but stay in a small pool (a few letters or ~10 words at M P L), so the same items come back.
- Each game has one difficulty: same number of choices, same distractors, always pictures, always capitals.

## Read first
- `packages/core/src/session.ts` (`buildSession`, pools, `isMastered`), `curriculum.ts`, `adaptive.ts`, `speed.ts` (S18's per-letter speed: the pattern to follow)
- `apps/child/src/games/types.ts` (`RoundContext`) and two games' `round.ts` (`quale-parola`, `suono-lettera`)
- CLAUDE.md "Learning rules" (confidence first: these rules must still hold)

## Steps
1. **Agree the rules with the user first** (show a short table, then build). Proposal:
   - **Levels per game and item**, from her results in `core` (like `letterSoundSpeed`): level 1 (new) → 2 (2 right, no recent error) → 3 (4 right). A recent mistake drops one level. Pure function + unit tests per rule.
   - **What a level changes** (each game picks what fits; `RoundContext` gets `level`):
     - more choices (3 → 4), closer distractors (minimal pairs, same first letter);
     - fewer supports (no picture under the word at level 3; no auto-play where the prompt can be read);
     - **lower case**: capitals stay the default (grade 1); a word or letter she has mastered in capitals can come back in lower case at level 3, unless the parents chose lower case for everything (S18 `letterCase`). The b d p q game stays lower case.
     - letter sounds already speed up 75% → 88% → 100% (S18).
   - **Fresh items**: mastered items count as "seen enough" and are mostly replaced by review-due or preview items; when most of her stage is mastered, the preview share grows on its own (still never 2 previews in a row; meet rounds first).
   - **Optional auto-advance**: when ≥ 80% of her stage is mastered, suggest the next stage to the parents (parent view note) rather than moving her: the class stage stays theirs to set.
2. Implement in `core` with a unit test per rule; games read `level` from `RoundContext`.
3. Parent view: show her level per game in the progress card.
4. e2e: a test that plays the same game twice with all answers right and checks the second session is harder (e.g. 4 choices, or a lower-case word).

## Done when
Two sessions in a row with all answers right don't look the same, the confidence rules still pass their tests, and the parents agreed the table.
