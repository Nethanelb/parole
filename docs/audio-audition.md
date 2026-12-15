# Voice audition

Before we generate 653 clips (S18), the parents and an Italian speaker pick one neural voice. The audition makes every candidate voice say the same 20 items and shows them side by side.

## Run it

1. Copy `tools/audio/.env.example` to `tools/audio/.env` (git-ignored) and fill in what you have:
   - `GOOGLE_TTS_API_KEY`: a Google Cloud API key restricted to the Text-to-Speech API.
   - `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` (e.g. `westeurope`): an Azure AI Speech resource.
   A vendor is only used when its key is set. With no key at all, the tool uses two silent mock voices (handy to check the page, useless to listen to).
2. `pnpm audio:audition`. It prints every Italian voice each vendor offers, picks up to 4 per vendor (Google Neural2/Wavenet, Azure neural; female voices first), and writes:
   - `tools/audio/audition/<vendor>-<voice>/<item>.mp3`
   - `tools/audio/audition/index.html`: open it in a browser, straight from the disk.
3. Options:
   - `--voices it-IT-ElsaNeural,it-IT-Neural2-A`: exactly these voices (names from the printed list).
   - `--max 6` or `--all`: more voices per vendor.
   - `--force`: re-synthesise files that already exist (by default re-runs reuse them and cost nothing).
   - `--mock`: the silent mock voices even when keys are set.

The output folder is git-ignored. Keys are sent in request headers only and are scrubbed from any error the tool prints.

## The page

One row per item, one column per voice, a ▶ button in each cell (56 px). Under each item is what to listen for. The last row has a notes box per voice and a "my pick" choice; both are kept in this browser's localStorage, nowhere else. A cell that says "failed" has the vendor's error in its tooltip.

## What to listen for

Listen together with an Italian speaker, ideally on the phone she uses, at the volume she uses.

- **Open, clear vowels.** `mano`, `sole` / `sale`: a child must hear O and A apart without effort.
- **Double consonants.** `palla` vs `pala`: the LL must be clearly longer. This is a whole game (Una o due?).
- **Z.** `zaino` should start with a voiced /dz/; `pizza` has a long voiceless /tts/. A voice that gets these wrong will mislead her.
- **GN and CH.** `gnomo` with one /ɲ/ sound, `chiave` with a /k/.
- **Letter sounds, not letter names.** `/m/`, `/s/`, `/dz/`, `/v/` must come out as a sound (a hum, a hiss, a buzz), not as "emme", "esse", "zeta", "vu". Compare `/m/` with the `emme` row: they must differ. Many voices ignore IPA; if every voice fails here, we record the letter sounds by hand (the native speaker list, before S18) rather than ship wrong ones.
- **Syllables.** `ma · no` should be two clean syllables with a real pause, not a stretched word.
- **Slow.** `mano (slow)` at 70% should still sound natural, not robotic.
- **Sentences.** A calm, warm pace; no rushing, no flat reading.
- **Praise.** `Bravissima!` should sound glad, not fake. She hears it a lot.
- **Overall.** A friendly, young-sounding female voice is the default, but pick what she listens to best.

## Record the choice

Write the vendor (`google` or `azure`) and the voice name in `tools/audio/config.json`, and in docs/TRACKER.md under the handoff notes. S18 generates every clip with that voice.
