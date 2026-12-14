# S04: Content schemas and prototype content

**Goal:** all the prototype's content, moved into validated JSON in a single model, with a validator that CI runs.

## Read first
- `docs/PLAN.md`, section "Key designs → Content model"
- `prototype/index.html`, **only the content constants**: search for `const BASE`, `const EM`, `const MIN`, `const RHY`, `const DBL`, `const SENT`, `const PAIRS`, `const HINT`, `const LNAME` and `const LHINT`

## Steps
1. **`packages/content/src/schema.ts`** (Zod; export the inferred types):
   - `Word { id, text, syllables: string[], emoji, tags: string[], stage: string | null, source: 'base'|'notebook', reviewed: boolean }`
   - `Relations { minimalPairs: [id,id][], rhymeGroups: id[][], doubles: {correct: id, wrong: string, emoji}[] }`. `wrong` is a misspelling, not a word id.
   - `Sentence { id, text, emoji, wordIds: string[] }`
   - `LetterSound { letter, kind: 'name'|'sound', ipa, say?: string }` (`say` keeps the prototype's LNAME, e.g. b → "bi")
   - `LanguageConfig { code, dir: 'ltr'|'rtl', vowels: string[], alphabet: string[], confusablePairs: [string,string][], letterHints: Record<string,string>, shapeHints: Record<string,string> }`
   - `CurriculumStage { id, order, letters: string[], patterns: string[], label }`. The schema goes in now; the data comes in S05.
   - `LessonPack { id, version, lang, words, relations, sentences, letters, curriculum }`
2. **Data in `packages/content/data/it/`**
   - `words.json`: every `BASE` word, plus every word that appears only in `EM`, `MIN` or `RHY` (luna, lana, pane, cane, sera, duna, cuore, cuoco, amore, oro, …), with correct syllables. `stage: null` for now; `reviewed: false` for words added beyond the prototype.
   - `relations.json` from `MIN`, `RHY` and `DBL`.
   - `sentences.json` from `SENT` (ids `s001…`); `wordIds` lists the words found in the bank.
   - `letters.json`: the b/d/p/q names from `LNAME`. Letter *sounds* (IPA) for the Italian alphabet: M /m/, N /n/, S /s/, Z /dz/, F /f/, V /v/, B /b/, D /d/, P /p/, T /t/, L /l/, R /r/ and the vowels.
   - `language.json`: Italian vowels including accented ones, the alphabet (21 letters plus j k w x y as foreign), the confusable pairs from `PAIRS`, and the hints from `HINT` and `LHINT`.
3. **`src/load.ts`:** `loadLanguage('it')` imports the JSON, parses it with the schemas and returns a typed `LessonPack` (the base pack).
4. **`src/validate.ts`**, plus the `pnpm content:check` script, which is added to `check`. It verifies:
   - ids are unique and references resolve (relations, sentences)
   - `syllables.join('') === text`
   - every emoji is present
   - lowercase text with only allowed letters
   - no duplicate minimal pairs

   It prints clear errors and exits with code 1.
5. Unit tests: the base pack loads; each validator rule catches a broken fixture.

## Done when
- `pnpm check` (including `content:check`) passes.
- The word count matches the prototype's union of words.
- `docs/content-guide.md` explains how to add a word, a pair and a sentence.

## Out of scope
Curriculum data and new words (S05), audio clip ids (S09).
