# S22c: Pictures for the word bank (ARASAAC pictograms)

**Goal:** words with no fitting emoji get a picture when a clear one exists: pictograms from ARASAAC, a library made for children with language and learning needs. More words can then play in the picture games (Quale parola, Che lettera, Batti le sillabe, Il robot parla…), and Dettato/Costruisci show a picture instead of 👂.

## Why
S22b (2026-12-18): about 850 new words, only 127 with an emoji. The parents asked whether pictures can come from the internet; agreed to do it in its own session.

## Facts to check first
- ARASAAC: pictograms by Sergio Palao, owned by the Government of Aragón, licence **CC BY-NC-SA 4.0** (credit, non-commercial, share-alike). Check the current terms on arasaac.org and record them in `docs/wordbank-sources.md` before downloading anything. The app is free and non-commercial; the credit goes in the parent area and the README.
- API: `https://api.arasaac.org/v1/pictograms/it/search/<word>` (Italian keywords) and PNG downloads by id (pick a small resolution). Check the API's own usage terms.

## Read first
- `docs/TRACKER.md` (S22b handoff), `docs/wordbank-sources.md`, `docs/architecture.md` "Word bank (S22b)"
- `packages/content/src/schema.ts` (`emoji`), `packages/content/src/pictures.test.ts`
- `apps/child/src/games/shared.ts` (`hasEmoji`, `NO_PICTURE`, `pictureChoice`), `session/MeetRound.tsx`
- `apps/child/src/audio/preload.ts` (first-run download, cache, "📱 This device" counts)
- `tools/wordbank/src/import.ts`

## Steps
1. **Rules table first** with the user: which words get a pictogram (only where it clearly shows the word, as with emoji), pictogram vs emoji when both exist (keep the emoji?), style mix (emoji and pictograms side by side in one round?), image size and format, where the credit shows.
2. **Schema:** a word gets an optional `picture` (a file under `packages/picture-assets/` or similar) next to `emoji`; `hasEmoji` becomes "has a picture". A picture is used once, like an emoji. The `MISLEADING` rule still applies.
3. **Tool:** `pnpm words:pictures` searches ARASAAC for words with no picture, downloads candidates into a git-ignored cache, and writes a review page (picture + word, ✓/✗) for the parents; only accepted pictures are committed, with their ARASAAC id for the credit. No picture without a person's ✓.
4. **App:** every picture game and the meet card render `picture` as an `<img>` (alt = the word for screen readers, except where the word is the answer), sized like the emoji; dark mode readable.
5. **Offline:** pictures download with the clips on the first run (same cache, resumable), "📱 This device" counts them; e2e proves a picture game shows a pictogram in airplane mode.
6. **Docs:** credit line (parent area + README), `docs/wordbank-sources.md`, architecture.

## Done when
Every bank word with a clear pictogram shows it (parents approved each), picture games use them, everything works offline, and the licence and credit are recorded.
