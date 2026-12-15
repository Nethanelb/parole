# Content guide

All lesson content lives in `packages/content/data/<lang>/` as JSON. The schemas are in `packages/content/src/schema.ts`; the rules that schemas can't express are in `src/validate.ts`. Run **`pnpm content:stages`**, **`pnpm content:review`** and then **`pnpm content:check`** after every change (it is part of `pnpm check`, so CI runs it too). It prints each problem with its path, e.g. `[it] words[3] "naso": syllables "na-zo" don't spell "naso"`.

## Files (Italian: `data/it/`)

| File | Holds |
|---|---|
| `words.json` | The word bank |
| `relations.json` | Minimal pairs, rhyme groups, single/double-letter pairs |
| `sentences.json` | Short reading sentences |
| `letters.json` | Letter names (b → "bi") and letter sounds (IPA) |
| `language.json` | Vowels, alphabet, foreign letters, confusable sound pairs, hints |
| `curriculum.json` | Curriculum stages, in teaching order |
| `pronunciation.json` | Audio fixes per clip id (read by `pnpm audio:generate`, not part of the pack) |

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
  "stage": "c-g-soft",
  "source": "base",
  "reviewed": false
}
```

- `id` is a stable lowercase slug; use the word itself. Never change an id once it has shipped: attempts refer to it.
- `text` is lower case, using only letters from `language.json` (alphabet, foreign letters, accented vowels).
- `syllables` must join back into `text` exactly (Italian school syllabification: `gat-to`, `cap-pel-lo`).
- `emoji` is required: games show it as the picture.
- `reviewed` stays `false` until a teacher or parent has checked the word and its syllables.
- `stage` is the curriculum stage id. Don't type it: run `pnpm content:stages`, which works it out (see below). `content:check` fails if it doesn't match.
- Then make its audio: `pnpm audio:generate` (only new clips are made), and listen in `pnpm audio:review`. `pnpm audio:check` fails while a word up to the `doubles` stage has no audio.

## Fix a pronunciation

If the review page flags a clip the voice says wrong, add an override to `pronunciation.json`, keyed by clip id, then run `pnpm audio:generate` (only that clip is remade):

```json
{
  "it/word/zaino/normal": { "ipa": "ˈdzaino", "note": "z is voiced" },
  "it/word/zaino/slow": { "ipa": "ˈdzaino" },
  "it/word/ancora/syl": { "ssml": "<speak xml:lang=\"it-IT\">an<break time=\"400ms\"/>co<break time=\"400ms\"/>ra</speak>" }
}
```

`ipa` keeps the clip's speed (slow is still 70%); `ssml` replaces the whole clip (needed for `syl`). An override applies to every voice of that clip.

## Add a minimal pair, rhyme group or double

In `relations.json`, use word ids that exist in `words.json`:

- `minimalPairs`: `["sole", "sale"]`. Words that differ by one sound. The same pair twice (in either order) is an error.
- `rhymeGroups`: `["luna", "duna"]`. Two or more words that rhyme.
- `doubles`: `{ "correct": "gatto", "wrong": "gato", "emoji": "🐱" }`. `correct` is a word id; `wrong` is the misspelling the game shows next to it (not a word id).

## Add a sentence

Append to `sentences.json` with the next id (`s013`, `s014`, …):

```json
{ "id": "s024", "text": "Il gatto è sul letto", "emoji": "🐱", "wordIds": ["gatto"], "stage": null }
```

`wordIds` lists the bank words that appear in the sentence; each must exist and must appear in `text`. A sentence's `stage` is computed from *every* word in its text (including "il", "ha", …), so run `pnpm content:stages`. No word in `wordIds` may come from a later stage.

## Curriculum and stages

`curriculum.json` lists the stages in teaching order (Italian first grade): vowels → M P L → S T N → R D F V B → hard C/G → soft C/G → CH/GH → Z/QU → doubles → GN/GLI/SC → consonant clusters → sentences. Each stage has the `letters` and `patterns` it teaches, an optional `minWords` and `minSentences` (the validator checks the bank has at least that many at the stage).

`src/stage.ts` turns a word into the keys it needs and picks the first stage that has taught all of them:

- a vowel or consonant is its letter (accents ignored: papà → p a p a);
- C/G before A O U is `ca` `co` `cu` `ga` `go` `gu`; before E I it is `ce` `ci` `ge` `gi`; before a consonant it is just `c` / `g`;
- `che` `chi` `ghe` `ghi`, `gn`, `gli`, `sce` `sci`, `qu` are patterns; an H on its own (ha, ho) is the letter `h`, taught with CH/GH;
- two equal consonants in a row (palla, occhio, acqua) add `double`; two different ones (treno, dente, pesca) add `cluster`.

So "quadro" needs QU (stage 8) and a cluster (stage 11): its stage is `clusters`. Nasal + consonant (fungo, dente) also counts as a cluster: these closed syllables are harder to decode.

## Teacher review sheet

`pnpm content:review` writes `docs/review/word-bank-it.md`, a table per stage (word, syllables, picture, checked) for a teacher to check. `content:check` fails if the sheet is out of date. When a teacher confirms a word, set its `reviewed` to `true` and regenerate the sheet.
