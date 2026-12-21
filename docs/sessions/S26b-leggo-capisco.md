# S26b: Leggo e capisco (replaces Vero o falso?), pictures review

**Goal:** the parents saw "Papà ama la mela" under a 🍎 and asked what Vero o falso? tests: a picture can only show one noun, so the game was "find the noun", not understanding. Their rule (2026-12-21): no pictograms for teaching; she must learn to read, write and understand. Replace the game, and review every other game's pictures.

## Read first
- `docs/architecture.md` "Adding a game" and "Games: Scatole dei suoni (S25)"
- `apps/child/src/games/separa-parole/`, `costruisci-parola/` (sentence items, word tiles)

## Steps
1. **Leggo e capisco** (`leggo-capisco`, skill `sentence-reading`, track frasi, from `m-p-l`), no picture: level 1 a spoken question about the sentence, 3 written answers; level 2 + which of two sentences makes sense; level 3 + hear the sentence and build it from its words (production).
2. Content: `questions` and `nonsense` for the 31 sentences (replacing `false`), with validator rules (answer in the sentence, wrong ones not, all readable at its stage). Clips `sentence/<id>/q<n>`, `ui/quale-frase`, `ui/ora-leggo-capisco`.
3. Review of the pictures in every other game: `docs/review/pictures-in-games.md` (changes wait for the parents).
4. Unit tests, e2e offline.

## Done when
Leggo e capisco plays offline at M P L and passes its e2e test; `pnpm audio:generate` (on the PC: the cloud session had no Azure key) records the 57 new clips, then `pnpm check` is green (done 2026-12-21, #59).
