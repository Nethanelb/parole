/** Loads the base lesson pack for a language from the JSON in `data/`. */
import type { LanguageCode } from '@parole/core';
import curriculumIt from '../data/it/curriculum.json' with { type: 'json' };
import functionWordsIt from '../data/it/function-words.json' with { type: 'json' };
import languageIt from '../data/it/language.json' with { type: 'json' };
import lettersIt from '../data/it/letters.json' with { type: 'json' };
import pictogramsIt from '../data/it/pictograms.json' with { type: 'json' };
import relationsIt from '../data/it/relations.json' with { type: 'json' };
import sentencesIt from '../data/it/sentences.json' with { type: 'json' };
import unitsIt from '../data/it/units.json' with { type: 'json' };
import wordsIt from '../data/it/words.json' with { type: 'json' };
import bankIt from '../data/it/words-bank.json' with { type: 'json' };
import { curriculumFileStageSchema, type LessonPack, lessonPackSchema, unitSchema } from './schema';
import { buildCurriculum } from './units';

/** Bump when the base content changes, so devices know to refresh their cache. */
export const BASE_PACK_VERSION = 2;

/** The unparsed curriculum files for each language (stages → units, and the units). */
export const RAW_CURRICULA: Record<LanguageCode, { curriculum: unknown; units: unknown }> = {
  it: { curriculum: curriculumIt, units: unitsIt },
};

/** The groups of `data/<lang>/function-words.json` as one set (`_note` is a comment). */
function wordSet(file: Record<string, unknown>): ReadonlySet<string> {
  return new Set(
    Object.entries(file)
      .filter(([key, value]) => !key.startsWith('_') && Array.isArray(value))
      .flatMap(([, value]) => value as string[]),
  );
}

/**
 * Words no picture can show (S22e: articles, prepositions, pronouns, possessives, …): they never
 * get one, so picture games leave them out; reading and spelling games still play them.
 */
export const FUNCTION_WORDS: Record<LanguageCode, ReadonlySet<string>> = {
  it: wordSet(functionWordsIt),
};

/**
 * A word's picked ARASAAC pictogram (S22c, `data/<lang>/pictograms.json`), next to its emoji.
 * One map for hand-made and bank words, so neither word file changes. A function word gets
 * neither (S22e), whatever the files say.
 */
function withPictograms(
  words: readonly unknown[],
  map: Record<string, number>,
  noPicture: ReadonlySet<string>,
): unknown[] {
  return words.map((w) => {
    const { id, text } = w as { id?: string; text?: string };
    if (text !== undefined && noPicture.has(text)) return { ...(w as object), emoji: '' };
    const pictogram = id === undefined ? undefined : map[id];
    return pictogram === undefined ? w : { ...(w as object), pictogram };
  });
}

/** The unparsed base pack for each language, straight from the JSON files. */
export const RAW_PACKS: Record<LanguageCode, Record<string, unknown>> = {
  it: {
    id: 'it-base',
    version: BASE_PACK_VERSION,
    lang: 'it',
    language: languageIt,
    // Hand-made words first (S04–S05), then the generated word bank (S22b, `pnpm words:import`).
    words: withPictograms([...wordsIt, ...bankIt], pictogramsIt, FUNCTION_WORDS.it),
    relations: relationsIt,
    sentences: sentencesIt,
    letters: lettersIt,
  },
};

/** The curriculum (stages with their units' keys) and the units of `lang`. */
export function loadCurriculum(lang: LanguageCode): ReturnType<typeof buildCurriculum> {
  const raw = RAW_CURRICULA[lang];
  return buildCurriculum(
    curriculumFileStageSchema.array().parse(raw.curriculum),
    unitSchema.array().parse(raw.units),
  );
}

/** Parses the base pack for `lang`. Throws a ZodError if the JSON has the wrong shape. */
export function loadLanguage(lang: LanguageCode): LessonPack {
  return lessonPackSchema.parse({ ...RAW_PACKS[lang], ...loadCurriculum(lang) });
}
