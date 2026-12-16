# S23: Voicing and mirror confusions, treated differently

**Goal:** the app tells a sound confusion (P/B, T/D, F/V, C/G) from a visual one (b/d, p/q, reversed letters) and answers each its own way, and never introduces both letters of a confusable pair as new in the same session.

## Why (research report, rules 1, 14, 15)
- Voicing swaps are auditory-phonological; mirror swaps are visual-spatial, a different profile (SINPIA). Auditory-only training doesn't help reading, so letters are always on screen.
- **Voicing:** flag a swap when it appears on **≥ 2 separate days** on letters the class has taught. Response: secure each letter alone first, then **contrast rounds** with minimal pairs (TETTO/DETTO, FINO/VINO, nonwords like PERA/BERA), letters visible, with a "la gola vibra" cue (hand on the throat), mixed 1 contrast item to ≥ 3 known.
- **Mirror:** different anchor pictures for the two letters, capitals while fragile (uppercase B and D aren't mirror images), separated in time. Not counted as a phonological signal.
Thresholds are inferences: constants, logged.

## What exists
`Attempt.pair` / `wrongChoice`, `progress.pairs`, `byConfusion` look-alikes (S18c), the b d p q game (lower case on purpose), Che lettera, Quale parola (minimal pairs), `relations.json` pairs.

## Read first
- `docs/TRACKER.md` (handoff notes S11, S12, S18c, S21)
- `packages/core/src/lang.ts`, `adaptive.ts`, `session.ts`; `packages/content/data/it/language.json`, `relations.json`
- `apps/child/src/games/che-lettera/`, `apps/child/src/games/bdpq/`, `apps/child/src/games/quale-parola/`

## Steps
1. **Rules table first** with the user (which pairs are voicing, mirror, or other such as M/N, R/L; the cue wording).
2. **Language config:** `confusionKinds` (pair → `voicing` | `mirror` | `other`), Italian filled in; schema + validator.
3. **Core:** `confusionFlags(attempts, taughtUnits)` (same swap on ≥ 2 days, taught letters only); the session builder rule "never both members of a pair new in one session" (unit test); for a flagged voicing pair, a plan that secures each letter alone, then mixes contrast items 1 : 3 with known ones.
4. **Content:** contrast pairs per voicing pair in `relations.json`, nonwords allowed (`nonword: true`, never shown as a word to learn, never in the album). New clips: the nonwords and the cue phrase ("Metti la mano sulla gola: vibra?"); generate with `pnpm audio:generate` (keys in `tools/audio/.env`) and have the parents listen before merging.
5. **Games:** Quale parola uses the contrast pairs for a flagged pair, letters visible, cue in the hint; b d p q keeps mirror letters apart in time and with distinct anchors.
6. Parent "How she is learning": "sounds she mixes up" vs "letters she flips", plain words, no labels.

## Done when
A voicing swap on two days brings contrast rounds with the cue, mirror swaps are handled separately, and no session meets both letters of a pair as new.
