# S25: Games: Scatole dei suoni, Vero o falso?

**Goal:** two new games: segmenting a word into its sounds with the letters filling in (production), and reading a sentence to judge it against a picture (reading for meaning).

## Read first
- `docs/TRACKER.md` (handoff notes S10, S11, S14, S21, S24)
- `docs/architecture.md` "Adding a game" and the S24 game audit table
- `apps/child/src/games/robot-parla/` (simply decodable words, sound clips) and `apps/child/src/games/leggi-trova/` (sentence items)
- `packages/core/src/lang.ts` (`isSimplyDecodable`)

## Steps
1. **Scatole dei suoni** (`scatole-suoni`, skill `segmenting`, track ascolto or parole): Elkonin boxes. The word plays; one box per sound; she taps a box for each sound she hears in order, and each tapped box fills with its letter (letters always on screen: research rule 1). Simply decodable words of taught units only. Level 2: she picks the letter for each box from 2–3 tiles (production: counts for S21 mastery). Hint: the word said syllable by syllable (as Il robot parla).
2. **Vero o falso?** (`vero-falso`, skill `sentence-reading`, track frasi): a sentence she can read at her units and a picture; 👍 / 👎. Falsehoods change one word (cane ↔ gatto), never a trick. No auto-play of the sentence; 🔊 reads it on request (as Leggi e trova). Needs a picture per sentence pair: content field `picture` (emoji) + a `false` variant; the validator checks both sentences are readable at the same stage.
3. Content and audio: any new sentences or words go through `pnpm audio:generate` and the parents' listen (keys in `tools/audio/.env`).
4. Unit tests per round builder; e2e offline for each game (`games/*.spec.ts`, `playSession` + `expectNoRed`).

## Done when
Both games play offline at her units, show letters, and pass their e2e tests.
