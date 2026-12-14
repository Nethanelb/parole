# S16: Word album, parent gate, local parent view

**Goal:** the confidence album for her, and a local parent area that sets her curriculum stage and lets parents type in notebook words until photo reading arrives in M2.

## Read first
- `docs/PLAN.md`, section "Product rules for learning"
- `apps/child/src/data/*`, `core/src/progress.ts`, `core/src/curriculum.ts`
- `prototype/index.html`, **only** `function renderParent` and the parent `<section>` markup with its tips text, to port

## Steps
1. **`album`: Il mio album delle parole** (`src/album/`; on home, a big 📒 button)
   - A grid of stickers, one per word she has met: the emoji plus `<ColoredWord>`.
   - States: **met** (pale), **learning** (normal) and **mastered** (a gold border, when mastery ≥ 0.8 over 5+ attempts).
   - Tapping a sticker plays the word. New stickers since her last visit get a gentle "Nuovo!" badge.
   - The album is never a score or a percentage, and never shows mistakes.
2. **Parent gate** (`#/parent`): "Hold for 3 seconds", then a simple sum written in words in English ("seven plus five"). There's no PIN to forget. The parent area UI is in **English** (`i18n/en.json`).
3. **Parent view** (`src/parent-local/`)
   - **Progress:** first-try accuracy per skill (bars), trickiest words, letter-pair confusions, **new words met this week** and time played this week. Port the prototype's layout.
   - **Class stage:** a dropdown of the curriculum stages ("What is her class learning now?"), which saves `position` with `setBy: 'parent'`.
   - **Practice mix:** 3 linked sliders (current, review, preview) that always add up to 100%, with presets "Ripasso" (70/30/0), "Bilanciato" (50/30/20) and "Avanti!" (40/25/35).
   - **Notebook words (manual):** a form with word, syllables (auto-suggested by splitting on vowels, editable), emoji picker (a short list) and an optional "she wrote". It saves to `localWords`. A word with "she wrote" filled in is marked hard.
   - **Device:** whether persistent storage was granted, attempts stored, missing clips (top 10), app version.
   - **Calm and confidence tips:** port the prototype's text exactly, including "not medical advice", plus a "practice aid, not a diagnosis" line.
4. e2e:
   - The gate blocks a quick tap.
   - Adding a notebook word makes it appear in the next session as `current`.
   - Changing the stage changes which preview words come up (check through the planned session in a test hook).

## Done when
`pnpm check` and `pnpm e2e` pass. TRACKER: remind the parents to set the class stage.
