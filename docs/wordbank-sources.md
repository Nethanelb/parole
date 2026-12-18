# Word-bank sources (S22b)

Where the words in `packages/content/data/it/words-bank.json` come from, and the licence of each source. A list with an unclear licence is never used.

| Source | What it gives | Licence | In the repo? |
|---|---|---|---|
| Candidate lists written by Claude (`tools/wordbank/it/candidates.txt`), 2026-12-18 | The words themselves: a 6-year-old's vocabulary (food, animals, home, school, body, family, simple verbs and adjectives, short function words), grouped by unit | Project's own work | Yes |
| [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords), `content/2018/it/it_50k.txt` (word counts from OpenSubtitles) | A check only: candidates missing from the 50,000 most frequent Italian words are tagged `rare` for the parents' skim; nothing is taken from the list | Content CC BY-SA 4.0, code MIT | No: downloaded by `pnpm words:freq` into the git-ignored `tools/wordbank/.cache/`; only the derived yes/no list (`rare.txt`) of our own candidates is committed |
| Emoji (Unicode) | Pictures for 127 bank words, chosen one by one (`tools/wordbank/it/pictures.txt`) | Characters, drawn by the phone's own emoji font | Yes (the map) |

| [ARASAAC](https://arasaac.org) pictograms (S22c), searched by Italian keyword through the public API (`api.arasaac.org/v1/pictograms/it/bestsearch/<word>`, then `/search/`), PNG 300 px from `static.arasaac.org` | Pictures for words with no fitting emoji, each picked by a parent from up to 4 candidates (`tools/wordbank/it/pictograms.txt`) | **CC BY-NC-SA 4.0**. Author Sergio Palao, owner Government of Aragón (Spain), source ARASAAC. Non-commercial use, credit, share-alike | Yes: the picked PNGs only, unchanged, in `packages/picture-assets/it/` with a licence README; candidates are cached in the git-ignored `tools/wordbank/.cache/` |

### ARASAAC terms (checked 2026-12-18)

From https://arasaac.org/terms-of-use (Spanish original): the pictograms are published under Creative Commons BY-NC-SA, allowed for non-profit use when the source and author are cited and the work is shared under the same licence; commercial use is excluded. ARASAAC asks for this credit, which Parole uses: *"Pictograms: Sergio Palao. Source: ARASAAC (https://arasaac.org). Licence: CC BY-NC-SA. Owner: Government of Aragón (Spain)."* The API repository (github.com/Arasaac/public-api) states no separate usage terms or rate limit; the tool searches 6 words at a time and caches every answer.

Where the credit shows: the parent area (bottom of the page), the README ("Credits"), `packages/picture-assets/README.md`. Parole is free and non-commercial, so it fits the licence. If Parole ever became commercial, the pictograms would have to go.

Which hits are offered (`tools/wordbank/src/pictograms.ts`): only pictograms whose keyword (or its plural) is exactly the word, never ones flagged for violence or sex, at most 4 per word. Emoji stay where they are: a pictogram only fills a word with none.

## Filters every word passes (`tools/wordbank/src/filters.ts`, each unit-tested)

- Lower-case Italian letters only (accented vowels allowed): no names, capitals, digits or apostrophes.
- No loanwords: no J K W X Y, and Italian endings only (a vowel, or L N R: `il`, `per`, `non`). Loanwords with Italian letters and endings (a word like "computer") are left to the parents' skim.
- 2 to 10 letters.
- Not on the deny list (`tools/wordbank/it/deny.txt`: violence, death, intimate body and toilet words, insults, alcohol and smoking, slang; plus anything the parents flag). The import report counts denied words but never lists them.
- Not an accent twin: an accented word whose plain spelling is also a word ("lì" / "li", "metà" / "meta") would be unfair in a dictation.
- The curriculum places it: a stage, and a unit that needs at least one consonant (a vowels-only word like "io" would open word games at the vowels).
- Sure syllables: `syllabify` (content) splits by Italian school rules; where unwritten stress decides ("zio" zi-o, "olio" o-lio, "pausa" pau-sa), the split comes from `tools/wordbank/it/syllables.txt` or the word waits.

## Batches

Batch 1 (2026-12-18): at most 45 new words per unit (pictures first, then shorter words), so the pack holds about 1,000 words and every thin unit gets all its candidates. Words over the limit are listed under "Next batch" in `docs/review/word-bank-import-it.md`; raise `MAX_PER_UNIT` in `tools/wordbank/src/import-cli.ts` (and add candidates) for the next batch.
