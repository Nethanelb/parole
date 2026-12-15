# S18: Audio: generate, review page, real clips in the app

**Goal:** real Italian audio for every required clip. Human recordings take priority, and a review page lets a native speaker approve or flag each clip.

## Read first
- `tools/audio/*` (from S17), `tools/audio/config.json` (the chosen voice)
- `core/src/clips.ts` (`requiredClips`), `packages/audio-assets/manifest.json`

## Steps
1. **`pnpm audio:generate`**
   - For every id in `requiredClips(base pack)`:
     - if `packages/audio-assets/human/<id>.mp3` exists, copy it in (`source: human`, review `ok`);
     - otherwise synthesise from the SSML for that clip kind.
   - Write the output to `clips/<id>.mp3`, mono at about 48 kbps.
   - **Skip a clip** when a hash of (SSML + voice + config) is unchanged; keep that hash in the manifest.
   - Update the manifest: `durationMs` (from ffprobe, or an MP3 header parser), `sha256`, `source`, `voice`. New clips start as `review: pending`.
   - Pronunciation overrides: `data/it/pronunciation.json` maps an id to custom SSML or IPA.
2. **Review page** (`pnpm audio:review`): a small local server (node:http) that serves a page listing every clip, filterable by status and kind.
   - Each clip has ▶︎, **Approve** and **Flag** (with a note).
   - Changes are written back to `manifest.json`. Keyboard shortcuts (space plays, A approves, F flags) make reviewing 500 clips quick.
3. **Recording guide** (`docs/recording-guide.md`): how a native speaker records `human/<id>.mp3` on a phone. *Optional for now:* the parents approved Palmira's TTS letter sounds (2026-12-15), so no recordings are planned; keep the guide short, for replacing a flagged clip later.
   - A quiet room, 15 cm from the phone, one take per file, half a second of silence at each end, and the letter **sounds**, not the names.
   - A generated checklist of the core ~100 word ids plus all letter-sound ids, by stage.
   - `pnpm audio:import <folder>` normalises loudness and trims silence (ffmpeg) into `human/`.
4. **The child app uses the real manifest:**
   - Remove the placeholder manifest from the build.
   - The content validator now **fails** if a clip needed by a word at or before the `doubles` stage is missing; later stages only warn.
5. **Two voices (parents' choice in S17):** `config.json` has a primary `voice` (Palmira) and `altVoices` (Isabella) for `altVoiceKinds` (`word`, `sentence`).
   - Generate those kinds in every voice; the manifest needs a per-voice variant for each such clip id (e.g. `variants: [{ voice, file, … }]`), so `audioManifestSchema` and the child player change.
   - The player alternates the voices for those clips (e.g. per session or per play); everything else (UI, hints, praise, letter sounds) always uses the primary voice.
   - Decide and note: do the `slow` and `syl` word variants alternate too? Default: no, primary only (they are teaching aids, like hints).
6. **Size check:** print the total size of the audio. Aim for under 15 MB for the base pack.

## Done when
All required clips exist and the app plays real Italian audio offline. TRACKER notes how many clips are still pending review.
