# S22b: A big word bank (about 1,000 words first, then thousands)

**Goal:** the bank grows from 149 words to about 1,000 (a first batch, built so it can grow to 2,000+ with the same tools), so practice stops cycling through the same handful. Every unit gets enough words, the thinnest first. Unit mastery is judged on a sample, so big units can still be mastered.

## Why
The parents (2026-12-17): "the app is very repetitive". Measured: 149 words, 132 with a picture; M has 1 word ("amo"), B 1, F 2, H 0. In an early step a game cycles through a few words. A dyslexic reader needs much more reading and spelling volume, with new words every day.

## Agreed with the parents (2026-12-17)
- **Pictures only where they fit.** Most new words have no fitting emoji (`emoji: ""`). They play only in reading and spelling games (Dettato, Costruisci la parola, Leggi e trova, Il treno, Separa le parole…), never in picture games. Picture games keep the picture words. A missing picture never shows the answer.
- **All audio is downloaded at once** on the first sync (about 60–90 MB). Revisit per-unit downloads only if her phone struggles: measure storage and the download time in "📱 This device".
- **Review = automatic filters plus a skim per unit.** No word-by-word review. The parents skim a list per unit (`content:review`) and flag odd words; a flagged word is removed with one line (a deny list). The existing 149 words keep `reviewed: true`; new words come in with `reviewed: false` and are playable.
- **Unit mastery on a sample**, not on 80% of all items (S22 follow-up): with 100+ words per unit, "80% of all" would never happen.
- **First batch ≈ 1,000 words**, weighted towards the thinnest units (M, B, F, P, then the other early consonants), then the rest.

## Read first
- `docs/TRACKER.md` (handoff notes S05, S18, S19 fix (empty emoji), S20, S21, S22)
- `packages/content/src/schema.ts`, `stage.ts`, `units.ts`, `validate.ts`, `review.ts`, `data/it/words.json`
- `packages/core/src/mastery.ts` (`masteredUnits`), `plan.ts` (`frontiers`)
- `tools/audio/` README section in `docs/audio-audition.md` and the S18 handoff (generate, hash skip, `trimTrailingSilence`, takes never `--force`d)
- `apps/child/src/games/*/round.ts` `eligible` functions (which games need a picture)

## Steps
1. **Rules table first** with the user (as S18b–S22): sample size for unit mastery, filters, per-unit targets, size limits.
2. **Word sources and the import tool** (`tools/wordbank`, Node only, `pnpm words:import`):
   - Candidates: common Italian words a 6-year-old knows (nouns, verbs, adjectives, simple function words), from openly licensed lists. Check and record each list's licence in `docs/wordbank-sources.md` (no list with an unclear licence). Claude can propose candidates too, but every word must still pass the filters below.
   - Filters (each with a unit test): lower-case Italian letters only (accented vowels allowed); no proper nouns, abbreviations, foreign words or loanwords with letters Italian doesn't use (k, w, x, y, j); a deny list of words unsuitable for a child (violence, body, insults, alcohol, death…), plus anything the parents flag; length 2–10 letters; `computeStage` / `computeUnits` must place the word (an unplaceable word is dropped and listed).
   - Syllables by rule (`syllabify(text)` in content: Italian rules for vowel groups, double consonants, s + consonant, consonant + l/r), with a test table of tricky words (diphthongs/hiatus: "mio", "paura", "aiuola"). Words the rule can't settle go to an exceptions file for the parents.
   - Pictures: keep the existing emoji map; add an emoji only when it clearly shows the word (a small curated map, not automatic). Everything else gets `emoji: ""`. The `pictures.test.ts` misleading list still applies.
   - Targets: each unit gets at least 20 words where the language allows it (H, accento, apostrofo can stay small: list them). The thinnest units are filled first.
3. **Content and validation:** `words.json` may get big. If needed, split it per unit (`data/it/words/*.json`, loaded and merged by `loadLanguage`), keeping ids stable (the 149 ids must not change: her log uses them). `validatePack` must stay fast; `content:check` reports counts per unit and per game. `pnpm content:review` writes one skim list per unit (word, syllables, picture, flag box).
4. **Unit mastery on a sample** (core `masteredUnits`): a unit is mastered when ≥ 80% of a **sample** is strictly mastered: the words she has practised most (up to `UNIT_SAMPLE`, for example 12), and the unit's letters, with at least `UNIT_MIN_ITEMS`. Words she has never practised don't block a unit. Unit test per rule; re-run the S21/S22 simulated learners; S22's `frontiers` uses it unchanged.
5. **Sessions with many words:** check that pools, need weights and the "every item before repeating" rules still behave with 100+ words per unit (new words are met through `meetNewCurrent` within S22's new-item budget). Make sure games that need a picture filter on `emoji !== ""` (`eligible`), and that reading/spelling games take every word. Add a unit test that a game never gets a word it can't show.
6. **Audio:** `pnpm audio:generate` for the new words (normal, slow, syllables + the Isabella variant). Before the full run, generate 20 new words and listen with the parents on the listening page (S18 lessons: check durations against the manifest, IPA overrides for words read as letter names). Then the full run (record time and cost in the tracker). `pnpm audio:check` must pass; the manifest stays reviewable (`pnpm audio:review` shows new clips as pending; reviewing them all is not required to play).
7. **Download and storage:** the first-run download bar must still work for about 60–90 MB, resume after a break (clips already cached are skipped), and "📱 This device" shows the total size and "Sounds ready offline: N of N". e2e: shorten tests that download every clip, if the suite gets too slow (S19c follow-up: a smaller test manifest or a shared warmed context).
8. **Docs:** README (word bank size, how to add words), `docs/wordbank-sources.md`, architecture "Word bank (S22b)", handoff notes.

## Done when
About 1,000 words are in the pack, each placed in a unit, with syllables and audio, and every unit has 20+ words where Italian allows it. Picture games only get picture words. Units are mastered on a sample. The app downloads and works offline on her phone. The parents have a per-unit skim list and a one-line way to remove a word. The import tool can run again for the next 1,000.
