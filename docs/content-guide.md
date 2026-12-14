# Content guide

All lesson content lives in `packages/content/data/<lang>/` as JSON. The schemas are in `packages/content/src/schema.ts`; the rules that schemas can't express are in `src/validate.ts`. Run **`pnpm content:check`** after every change (it is part of `pnpm check`, so CI runs it too). It prints each problem with its path, e.g. `[it] words[3] "naso": syllables "na-zo" don't spell "naso"`.

## Files (Italian: `data/it/`)

| File | Holds |
|---|---|
| `words.json` | The word bank |
| `relations.json` | Minimal pairs, rhyme groups, single/double-letter pairs |
| `sentences.json` | Short reading sentences |
| `letters.json` | Letter names (b → "bi") and letter sounds (IPA) |
| `language.json` | Vowels, alphabet, foreign letters, confusable sound pairs, hints |
| `curriculum.json` | Curriculum stages (empty until S05) |

`loadLanguage('it')` in `src/load.ts` puts them together into the base `LessonPack`. If you change the base content, bump `BASE_PACK_VERSION` in `load.ts`.

## Add a word

Append to `words.json`:

```json
{
  "id": "gelato",
  "text": "gelato",
  "syllables": ["ge", "la", "to"],
  "emoji": "🍦",
  "tags": [],
  "stage": null,
  "source": "base",
  "reviewed": false
}
```

- `id` is a stable lowercase slug; use the word itself. Never change an id once it has shipped: attempts refer to it.
- `text` is lower case, using only letters from `language.json` (alphabet, foreign letters, accented vowels).
- `syllables` must join back into `text` exactly (Italian school syllabification: `gat-to`, `cap-pel-lo`).
- `emoji` is required: games show it as the picture.
- `reviewed` stays `false` until a teacher or parent has checked the word and its syllables.
- `stage` is the curriculum stage id (filled in automatically from S05).

## Add a minimal pair, rhyme group or double

In `relations.json`, use word ids that exist in `words.json`:

- `minimalPairs`: `["sole", "sale"]`. Words that differ by one sound. The same pair twice (in either order) is an error.
- `rhymeGroups`: `["luna", "duna"]`. Two or more words that rhyme.
- `doubles`: `{ "correct": "gatto", "wrong": "gato", "emoji": "🐱" }`. `correct` is a word id; `wrong` is the misspelling the game shows next to it (not a word id).

## Add a sentence

Append to `sentences.json` with the next id (`s013`, `s014`, …):

```json
{ "id": "s013", "text": "Il gatto mangia", "emoji": "🐱", "wordIds": ["gatto"] }
```

`wordIds` lists the bank words that appear in the sentence; each must exist and must appear in `text`.
