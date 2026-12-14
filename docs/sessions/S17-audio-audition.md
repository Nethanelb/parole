# S17: Audio tools: TTS adapters and audition

**Goal:** the parents can listen to several Italian neural voices side by side and pick one, together with an Italian speaker.

**Needs from the user before starting:** a Google Cloud TTS API key and/or an Azure Speech key and region, put into `tools/audio/.env` (never committed). If none are available, build with a `mock` adapter and mark the session `WIP` until keys exist.

## Read first
- `docs/PLAN.md`, section "Key designs → Audio"
- `core/src/clips.ts`, `packages/audio-assets/manifest.json` (its shape)

## Steps
1. **The `tools/audio` package** (`@parole/audio-tools`, run with `tsx`): reads `.env` and writes `.env.example`, documenting `GOOGLE_TTS_API_KEY`, `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`.
2. **Adapter interface** `TtsAdapter { id, listVoices(lang), synth({ ssml, voice }): Promise<Buffer /* mp3 */> }`:
   - `google.ts`: REST `text:synthesize`, `audioEncoding: MP3`, 24 kHz.
   - `azure.ts`: REST `cognitiveservices/v1`, output `audio-24khz-48kbitrate-mono-mp3`.
   - `mock.ts`: returns the silent file.
   - Use plain `fetch`, not vendor SDKs. No key ever goes into logs.
3. **SSML builders** (`ssml.ts`):
   - `word(text, rate)`
   - `slow(text)` (rate 70%)
   - `syllables([..])` (each syllable with a 400 ms break)
   - `phoneme(ipa, fallbackText)` for letter sounds
   - `sentence(text)`
4. **`pnpm audio:audition`:** 20 fixed test items (mano, nave, zaino, gnomo, chiave, palla, sole/sale, letter sounds /m/ /s/ /dz/ /v/, syllables "ma-no", and 2 sentences). The output goes to `tools/audio/audition/<vendor>-<voice>/`, plus an `index.html` grid (items × voices) with play buttons and a notes field kept in localStorage, so it can be opened locally.
   - Default voices: the Italian Neural2/Wavenet voices for Google and the Italian neural voices (e.g. Elsa, Isabella) for Azure. List what `listVoices` returns and pick the female ones that sound like children's voices first.
5. `docs/audio-audition.md`: how to run it and what to listen for: open vowels, double consonants, Z /dz/ vs /ts/, and whether letter sounds come out as a sound rather than the letter's name.

## Done when
Running the audition produces the grid. The user picks a vendor and voice: write the choice in TRACKER under handoff notes and in `tools/audio/config.json`.
