/** Loads the base lesson pack for a language from the JSON in `data/`. */
import type { LanguageCode } from '@parole/core';
import curriculumIt from '../data/it/curriculum.json' with { type: 'json' };
import languageIt from '../data/it/language.json' with { type: 'json' };
import lettersIt from '../data/it/letters.json' with { type: 'json' };
import relationsIt from '../data/it/relations.json' with { type: 'json' };
import sentencesIt from '../data/it/sentences.json' with { type: 'json' };
import wordsIt from '../data/it/words.json' with { type: 'json' };
import { type LessonPack, lessonPackSchema } from './schema';

/** Bump when the base content changes, so devices know to refresh their cache. */
export const BASE_PACK_VERSION = 2;

/** The unparsed base pack for each language, straight from the JSON files. */
export const RAW_PACKS: Record<LanguageCode, unknown> = {
  it: {
    id: 'it-base',
    version: BASE_PACK_VERSION,
    lang: 'it',
    language: languageIt,
    words: wordsIt,
    relations: relationsIt,
    sentences: sentencesIt,
    letters: lettersIt,
    curriculum: curriculumIt,
  },
};

/** Parses the base pack for `lang`. Throws a ZodError if the JSON has the wrong shape. */
export function loadLanguage(lang: LanguageCode): LessonPack {
  return lessonPackSchema.parse(RAW_PACKS[lang]);
}
