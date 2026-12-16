# S27: Games: Cambia una lettera, Parole buffe

**Goal:** word chains where one letter changes each step, and made-up words read from her syllables (pure decoding, no picture memory possible).

## Read first
- `docs/TRACKER.md` (handoff notes S04, S05, S18c, S20, S23)
- `docs/architecture.md` "Adding a game"
- `packages/content/src/schema.ts`, `validate.ts`; `packages/content/data/it/relations.json`
- `apps/child/src/games/dettato/` (letter tiles)

## Steps
1. **Content `chains.json`:** chains of real words, each step a one-letter change (MARE → MORE → MURO…); the validator checks each step and that every word is readable at the chain's units.
2. **Nonwords:** a generator in `content` (Node script, output committed) builds made-up CV words from her taught syllables, with a blocklist (real words, rude or near-rude words); reuse S23's `nonword` flag. Parents skim the list before audio is made.
3. **Cambia una lettera** (`cambia-lettera`, skill `phoneme-manipulation`, track parole): the next word plays; she swaps one letter tile to make it. Production (S21).
4. **Parole buffe** (`parole-buffe`, skill `decoding`, track lettere or sillabe): a friendly alien shows a made-up word; she reads it and picks its sound among 2–3 clips. Nonwords never enter the album or the word list for parents' "tricky words".
5. Audio for nonwords and new chain words: `pnpm audio:generate`, then the parents listen (watch for letter names: S18 fixes 4).
6. Unit tests; e2e offline for each game.

## Done when
Both games play offline, nonwords are safe and listened to, and the e2e tests pass. M1.5 is done: tag `v0.2.0`.
