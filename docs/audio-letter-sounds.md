# Letter sounds: how each one is made, and why

Letter-sound clips (`it/letter/<x>/sound`, `sound-mid`, `sound-fast`) are made by `letterSound` in `tools/audio/src/clip-ssml.ts`, voice Palmira, at 75 / 88 / 100%. **Don't change one rule for all consonants without listening.** Two earlier fixes each broke a letter that way.

| Kind | Letters | How it's made | Why |
|---|---|---|---|
| Vowel | a e i o u | plain text | `aː` came out as "a-a" (parents, S18) |
| Stop | p t b d c g q z | IPA alone (`p`, `kw`, `dz`) | parents confirmed P this way (#21); `pə` came out as "pa" (no schwa in Italian), `pp` as two bursts, `pʰ` is ignored |
| Held | m n l r s f v | IPA three times (`lll`) | one smooth sound, no vowel; `lː` came out as "il" (L) / "eh" (R), `lə` as "la", text "llll" as separate bursts |

## How the choice was checked (2026-12-15)

The parents heard "pa" / "la" on the phone. Candidates were synthesised as 16 kHz WAV and checked two ways:

- **Azure speech-to-text** (`it-IT`, short-audio REST): a clip heard as a syllable has a vowel in it. `Cə` → "pa", "da", "la", "ma", "sa", "fa", "va" (the bug). `lː` → "i" (the parents' "il"). `lll` → nothing recognised for all 7 held sounds.
- **Loudness envelope** in 50 ms steps: `lll` is one continuous sound of 450–700 ms; text "ssss" has silences between 4 bursts.

B and D start with a short hum (voicing before the burst): that's how a voiced stop sounds. Speech-to-text guessed "mmm" at 0.16 confidence.

The parents confirm the final clips on a private listening page (https://claude.ai/artifact/XAFu9TtBGDLMNuMQona8VG). A letter that is still wrong gets a human recording (`human/` override, see [recording-guide.md](recording-guide.md)).

Il robot parla blends these same sounds ("mmm … a … nnn … o"), so a change here changes that game too.
