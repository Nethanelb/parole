# Letter sounds: how each one is made, and why

> **Read this first (2026-12-16): fixes before this date never reached her device.** Clips were cached by path, and the download skipped any path already cached, so a clip remade at the same path (the new "pa", the vowels) kept playing the old take ("pia", "a-a"). Clip URLs now carry the file's hash (`clipUrl` in `apps/child/src/audio/manifest.ts`: `…/pa.mp3?v=5754b14b…`) and the download removes cached clips the manifest no longer uses (`pruneStale`). **When the parents hear an old sound, first check that the phone took the update ("Aggiorna") and finished the download online, before touching any clip.**

> **Update (2026-12-16, S19b): O and U syllables, and per-clip voices.** The parents picked takes for the o/u syllables of m n s z f v b d p t l r on a listening page. Picked in Isabella HD: mo po pu nu so lo lu vo vu ro ru zo. Kept in Palmira (take 0, the word voice, sounded better to them): mu no su tu bo bu do du fo fu zu, which `pronunciation.json` pins with `"voice"`. **TO had no right take, so T is "ta te ti tu".** A `pronunciation.json` entry can now set a clip's own `voice` (with or without `ipa`/`ssml`). Il robot parla: PANE and PAPÀ (Palmira said "pia pe") are Isabella HD, APE (sounded like "ate") is Palmira with each syllable in IPA. To apply picks in another voice, first set the voice or SSML, then `pnpm audio:generate` (new `genHash`), then `pnpm audio:pick`.

> **Final state (2026-12-15, fix 7).** Letters are taught by syllables. The 45 letter syllables (`bySyllables`) and the vowel sounds are **Isabella HD, each take picked by the parents** (review `ok` in the manifest). Takes that drifted into English/French were remade with `--lang-tag`; go, pe and co also needed IPA (`pronunciation.json`). All other syllables (from words: "lu", "den"…) are **Palmira** (`kindVoice.syllable`; `letterSyllableVoice` keeps the letter syllables in Isabella HD). Il robot parla plays the word's `syl` clip (Palmira, "lu … na"), so a word never mixes voices.
>
> **Update (2026-12-15, fix 6): every consonant is said by its syllables; the parents pick each take.** Isabella HD adds a vowel to every lone consonant (P → "pe", S → "se-se", F → "fe-fe": hiss/vowel strips in the clips), so all consonants have `bySyllables` now (C "ca co cu", Q "qua que qui"); vowels stay alone. Il robot parla always says words syllable by syllable. Because each HD take differs, `pnpm audio:takes --ids … --n 3` writes takes to `tools/audio/takes/` (git-ignored), the parents pick on the listening page, and `pnpm audio:pick id=n,…` puts the take in place (same `genHash`, so `audio:generate` keeps it; review `ok`). Never `--force` a picked clip.
>
> **Update (2026-12-15, fix 5): letters, syllables and UI phrases are Isabella HD** (`it-IT-Isabella:DragonHDLatestNeural`, `voice` in `tools/audio/config.json`); words and sentences stay Palmira + Isabella (`kindVoice`). Why: Palmira says every R as one short tap, even in "rana" and "terra", so her "ra re ri" was "not Italian enough". The parents heard 8 voices and picked Isabella HD as the best rolled R. Notes on the HD voice:
> - It honours `<phoneme alphabet="ipa">` and signed prosody rates (`-25%`; a bare `75%` means *faster* in Azure, which `azureRates` already handles).
> - Its viseme events don't match the text, so the viseme check below can't be used for it; use speech-to-text and the parents' ear.
> - It's generative: each take differs, and on tiny inputs it sometimes adds sounds ("pi" came out 2.9 s). After generating, compare clip lengths with the previous voice and regenerate (`--only <id> --force`) any that are much longer. M, F and T single sounds stay ~1.5× Palmira's in every take.
>
> **Update (2026-12-15, fix 4): B D G Z L R V are said by their syllables.** The parents marked these 7 wrong in every form, so the games no longer play them alone. Il suono della lettera plays "ba … be … bi" (G: "ga … go … gu", so it stays hard) from the existing syllable clips (`bySyllables` in `packages/content/data/it/letters.json`), and Il robot parla says a word with one of them syllable by syllable ("lu … po"). This is how Italian classes teach consonants (fonosillabico). The parents refused other voices or recordings: everything stays Palmira. P T C Q M N S F keep the single sounds below, which the parents approved.
>
> What was tried and failed for the 7, so nobody repeats it:
> - IPA alone (`b`), IPA held (`lll`), IPA + schwa (`bə`): wrong, or "la"/"ba".
> - Cutting the consonant out of a word Palmira says (round 2: start of "banana", "rana"…): Azure's viseme timings lag the sound by ~50 ms, so the cut kept the vowel ("ba"). Round 3 cut on measured loudness + brightness (word ends "snob", "sud"; double letters "palla", "terra", "ovvio"), no vowel left by measurement, and still sounded wrong to the parents.
> - Palmira can't say a lone syllable either: as plain text she reads some as letter names.
>
> **Syllable clips with an IPA override** (`pronunciation.json`): ba, be, pa, pu, ca, na, ra, den, uc. As plain text Palmira read them as letter names; the viseme sequence shows it ("ra" → e-r-e-a, "pa" → p-i-a, "na" → e-n-e-a, "den" → d-i-e-n-n-e); with `<phoneme alphabet="ipa">` they come out as consonant + vowel. The other 141 syllables have the same visemes either way (open/closed "o" and "z" = "ts" aside). Check a new syllable the same way before shipping it.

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
