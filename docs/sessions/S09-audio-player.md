# S09: Audio player and manifest

**Goal:** the child app plays clips by id from a manifest, works offline, never uses speech synthesis, and logs any missing clip.

## Read first
- `docs/PLAN.md`, section "Key designs → Audio"
- `packages/content/src/schema.ts`, `apps/child/src/data/db.ts`

## Steps
1. **Clip ids** (`core/src/clips.ts`):
   - `clip.word(id, 'normal'|'slow'|'syl')` → `it/word/<id>/<variant>`
   - `clip.letter(letter, 'sound'|'name')`
   - `clip.syllable('ma')`
   - `clip.sentence(id)`
   - `clip.ui(key)`
   - `requiredClips(pack)` lists every id a pack needs, plus the UI phrases.
2. **Manifest schema** (in `content`): `{ version, clips: Record<id, { file, durationMs, sha256, source: 'tts'|'human'|'placeholder', voice?, review: 'pending'|'ok'|'flagged' }> }`.
3. **`packages/audio-assets`**
   - `clips/` holds the MP3 files; `manifest.json` sits at the package root.
   - A script, `pnpm audio:placeholders`, makes a manifest in which every required id points at **one** shared silent file, `clips/_silence.mp3` (about 0.3 s, tiny), with `source: 'placeholder'`. That way there's one file, not hundreds.
   - At build time, Vite copies `clips/` and `manifest.json` into the child build under `audio/`.
4. **`apps/child/src/audio/player.ts`**
   - `play(clipId): Promise<'played'|'missing'>`, `playSequence(ids, gapMs)` (used by blending in S14), `stop()`.
   - Uses an `HTMLAudioElement` pool; starting a new clip stops the current one.
   - Missing (not in the manifest, or the fetch fails offline): resolve `'missing'`, increment `missingClips` in Dexie, and fire a `clip-missing` event. The UI shows the word.
   - **There is no call to `speechSynthesis` anywhere.** Add a Biome rule or a test that fails if `speechSynthesis` appears in `apps/child/src`.
5. **First-run download** (`src/audio/preload.ts`): when the app is online and the clips aren't all cached yet, fetch every clip in the manifest into the `parole-audio-v1` cache in batches of 20, with a calm progress bar ("Preparo i suoni… 40%"). Remember when it has finished.
6. **Tests**
   - Unit: `requiredClips` covers the pack; a missing clip is logged.
   - e2e: after the first load, go offline and play a clip; there must be no network error.

## Done when
`pnpm check` and `pnpm e2e` pass, and the grep test proves speech synthesis is never used.

## Out of scope
Real audio (S17-S18).
