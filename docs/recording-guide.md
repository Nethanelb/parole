# Recording guide (optional)

**You don't need to record anything.** The parents approved the TTS voice, letter sounds included (2026-12-15). Use this only to replace a clip the review page flagged, or if you want a family voice for some words. A recording replaces the TTS clip of the main voice (Palmira); the second voice (Isabella) stays.

## What to record

The list is in [review/recording-checklist-it.md](review/recording-checklist-it.md): all letter sounds and the 115 words up to the "Doppie" stage, by stage. Record only the ones you need.

## How

- A quiet room: no TV, washing machine or open window. Soft furnishings help.
- Hold the phone about **15 cm** from your mouth, a little to the side so you don't breathe into it.
- **One take per file.** Leave about half a second of silence before and after: the import trims it.
- Speak calmly and clearly, as you would to a 6-year-old, without exaggerating.
- Letter **sounds**, not names: "mmm", not "emme"; "sss", not "esse". Hold the sounds that can be held (m, n, l, r, s, f, v and vowels) for about a second. For p, t, c, b, d, g, say the short sound with as little vowel after it as you can.

## File names

Use any voice-recorder app; the format doesn't matter (m4a, mp3, wav).

| What | File name |
|---|---|
| A word | the word: `mano.m4a` |
| A letter sound | `suono-m.m4a` |
| A letter name | `nome-b.m4a` |
| A syllable | `sillaba-ma.m4a` |
| A sentence | `frase-s001.m4a` (ids in the review page) |
| A spoken phrase | `ui-riprova.m4a` |

## Import

Put the files in a folder, then (needs [ffmpeg](https://ffmpeg.org/download.html) on PATH):

```sh
pnpm audio:import path/to/folder   # → packages/audio-assets/human/<clip id>.mp3
pnpm audio:generate                # uses the recordings, marked approved
pnpm audio:review                  # listen again
```

Commit `packages/audio-assets/human/`, `clips/` and `manifest.json`. To go back to TTS, delete the file in `human/` and run `pnpm audio:generate` again.
