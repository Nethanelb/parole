/**
 * Zod schemas for lesson content. They check shape only; cross-references and
 * spelling rules are checked by `validatePack` in validate.ts.
 */
import { type LanguageCode, SUPPORTED_LANGUAGES } from '@parole/core';
import { z } from 'zod';

export const languageCodeSchema: z.ZodType<LanguageCode> = z.enum(SUPPORTED_LANGUAGES);

const id = z.string().min(1);

export const wordSchema = z.object({
  /** Stable lowercase slug; for now it equals `text`. */
  id,
  text: z.string(),
  syllables: z.array(z.string()).min(1),
  emoji: z.string(),
  /**
   * ARASAAC pictogram id (S22c), for a word with no fitting emoji: the parents picked it
   * (`pnpm words:pictures`); the PNG is `packages/picture-assets/<lang>/<id>.png`. Merged in by
   * `loadLanguage` from `data/<lang>/pictograms.json`. CC BY-NC-SA, Sergio Palao, Gobierno de Aragón.
   */
  pictogram: z.number().int().positive().optional(),
  tags: z.array(z.string()),
  /** Curriculum stage id where the word becomes readable; `pnpm content:stages` computes it. */
  stage: z.string().nullable(),
  source: z.enum(['base', 'notebook']),
  /** False until a teacher or parent has checked the word and its syllables. */
  reviewed: z.boolean(),
});
export type Word = z.infer<typeof wordSchema>;

export const relationsSchema = z.object({
  minimalPairs: z.array(z.tuple([id, id])),
  rhymeGroups: z.array(z.array(id).min(2)),
  /** `wrong` is a misspelling shown next to the correct word, not a word id. */
  doubles: z.array(z.object({ correct: id, wrong: z.string().min(1), emoji: z.string() })),
  /**
   * Contrast pairs for a voicing pair (S23): two pack words one letter of the pair apart
   * (topo / dopo), for Quale parola's contrast rounds. Real words only (parents, 2026-12-20):
   * both sides are pack word ids, so both have clips and either can be the answer.
   */
  contrasts: z
    .array(
      z.object({
        /** core's `pairKey`, e.g. "B/P". */
        pair: z.string().regex(/^\p{Lu}\/\p{Lu}$/u),
        words: z.tuple([id, id]),
      }),
    )
    .default([]),
});
export type Relations = z.infer<typeof relationsSchema>;

/** Questions per sentence: each gets a clip, `sentence/<id>/q1`… */
export const MAX_QUESTIONS = 3;

export const sentenceSchema = z.object({
  id,
  text: z.string().min(1),
  emoji: z.string(),
  /** Bank words that appear in the sentence. */
  wordIds: z.array(id),
  /** Stage where every word of the sentence is readable; `pnpm content:stages` computes it. */
  stage: z.string().nullable(),
  /**
   * Leggo e capisco (replaces S25's Vero o falso?, parents 2026-12-21): questions about the
   * sentence, answered by tapping a written answer. `answer` is a part of the sentence ("La
   * mela"); `wrong` are two answers the sentence doesn't give. Answers are readable at the
   * sentence's stage; the question is spoken (`sentence/<id>/q<n>`), so it may use letters she
   * hasn't met (CHI, DOVE). Spoken, never pictured: she understands from the text alone.
   */
  questions: z
    .array(
      z.object({
        q: z.string().min(1),
        answer: z.string().min(1),
        wrong: z.tuple([z.string().min(1), z.string().min(1)]),
      }),
    )
    .max(MAX_QUESTIONS)
    .optional(),
  /**
   * Leggo e capisco, level 2: a sentence made of the same kind of words that makes no sense ("La
   * mela ama papà"), readable at the sentence's stage. She picks the one that makes sense.
   */
  nonsense: z.string().min(1).optional(),
});
export type Sentence = z.infer<typeof sentenceSchema>;

export const letterSoundSchema = z.object({
  letter: z.string().min(1),
  kind: z.enum(['name', 'sound']),
  ipa: z.string().min(1),
  /** How the name is spelled out for a child, e.g. b → "bi". */
  say: z.string().min(1).optional(),
  /**
   * A sound the voice can't say alone (B D G Z L R V in Italian: it spells them out or adds a
   * vowel, parents by ear, 2026-12-15): the games say its syllables instead, "ba, be, bi", as
   * Italian classes teach them (fonosillabico). Open syllables that keep the letter's sound.
   */
  bySyllables: z.array(z.string().min(2)).min(1).optional(),
});
export type LetterSound = z.infer<typeof letterSoundSchema>;

function isRegExp(src: string): boolean {
  try {
    new RegExp(src, 'u');
    return true;
  } catch {
    return false;
  }
}

export const languageConfigSchema = z.object({
  code: languageCodeSchema,
  dir: z.enum(['ltr', 'rtl']),
  /** Lower case, accented forms included. */
  vowels: z.array(z.string().length(1)).min(1),
  /** The native alphabet, lower case. */
  alphabet: z.array(z.string().length(1)).min(1),
  /** Letters that only appear in loanwords (Italian: j k w x y). */
  foreignLetters: z.array(z.string().length(1)),
  /**
   * Regular expressions (matched on lower case) for spellings where letters and sounds are not
   * one to one: soft C/G, H, GN, a double letter… Core's `isSimplyDecodable` uses them.
   */
  complexSpellings: z
    .array(z.string().refine((src) => isRegExp(src), 'not a valid regular expression'))
    .optional(),
  /**
   * Consonants never followed straight by a vowel, so they make no open syllable (Italian q is
   * always "qu"). Core's `openSyllables` skips them.
   */
  noOpenSyllables: z.array(z.string().length(1)).optional(),
  /**
   * Regular expressions (matched on a lower-case word) for words whose first letter does not
   * make that letter's taught sound: "uovo" starts with a glide, "gelato" with a soft G. Such
   * words are never a letter's example word (Il suono della lettera, S19b).
   */
  notLetterSoundStarts: z
    .array(z.string().refine((src) => isRegExp(src), 'not a valid regular expression'))
    .optional(),
  /** Letters that are easy to mix up, e.g. m/n: Che lettera and Dettato use them as look-alikes. */
  confusablePairs: z.array(z.tuple([z.string(), z.string()])),
  /**
   * What kind of mix-up each pair is (S23), keyed by core's `pairKey` ("B/P"): `voicing` (the
   * same mouth, the throat vibrates or not: P/B), `mirror` (the same shape flipped: b/d) or
   * `other` (M/N). Voicing and mirror swaps are answered differently and never counted together.
   */
  confusionKinds: z
    .record(z.string().regex(/^\p{Lu}\/\p{Lu}$/u), z.enum(['voicing', 'mirror', 'other']))
    .default({}),
  /** How to make the sound of a letter (mouth position), keyed by letter. */
  letterHints: z.record(z.string(), z.string()),
  /** How to tell mirror letters apart (b d p q), keyed by letter. */
  shapeHints: z.record(z.string(), z.string()),
  /**
   * One fixed picture word per mirror letter (S23: b banana, d dado): b d p q always says that
   * word, so each shape has its own anchor and the two letters never share pictures.
   */
  shapeAnchors: z.record(z.string(), z.string()).default({}),
});
export type LanguageConfig = z.infer<typeof languageConfigSchema>;

/**
 * One unit of the curriculum (S20): a letter, a sound pattern or a spelling rule, taught as one
 * block at school. Parents tick the units her class has done; `requires` are ticked with it.
 */
export const unitSchema = z.object({
  id,
  /** Italian, as the class says it ("C e G dure: CA CO CU, GA GO GU"). */
  label: z.string().min(1),
  /** Group in the parent list: vowels, consonants, hard-sounds, groups, last. */
  block: z.enum(['vowels', 'consonants', 'hard-sounds', 'groups', 'last']),
  /** Letters (stage keys) the unit teaches. */
  letters: z.array(z.string()),
  /** Sound patterns (stage keys) the unit teaches: `ca`, `chi`, `double`… */
  patterns: z.array(z.string()),
  /** Unit ids taught before this one (prerequisites). */
  requires: z.array(id),
  /** Position in the default order, when the class's order isn't known. */
  defaultOrder: z.number().int().positive(),
});
export type UnitFile = z.infer<typeof unitSchema>;

/** A unit as the pack holds it: plus the default stage it belongs to. */
export const packUnitSchema = unitSchema.extend({ stage: id });
export type Unit = z.infer<typeof packUnitSchema>;

/** A default stage in `curriculum.json`: a group of units, in the old 12-stage order. */
export const curriculumFileStageSchema = z.object({
  id,
  order: z.number().int().nonnegative(),
  /** The units this stage groups, in default order. */
  units: z.array(id).min(1),
  label: z.string().min(1),
  /** The bank must hold at least this many words at this stage. */
  minWords: z.number().int().nonnegative().optional(),
  /** The bank must hold at least this many sentences at this stage. */
  minSentences: z.number().int().nonnegative().optional(),
});
export type CurriculumFileStage = z.infer<typeof curriculumFileStageSchema>;

/**
 * A curriculum stage as the pack holds it: a default stage, or one step of her class's order
 * (`classPack`). `letters` and `patterns` are its units' keys, filled in on load.
 */
export const curriculumStageSchema = curriculumFileStageSchema.extend({
  letters: z.array(z.string()),
  patterns: z.array(z.string()),
});
export type CurriculumStage = z.infer<typeof curriculumStageSchema>;

export const lessonPackSchema = z.object({
  id,
  version: z.number().int().positive(),
  lang: languageCodeSchema,
  language: languageConfigSchema,
  words: z.array(wordSchema),
  relations: relationsSchema,
  sentences: z.array(sentenceSchema),
  letters: z.array(letterSoundSchema),
  curriculum: z.array(curriculumStageSchema),
  /** Every unit, in default order, with its default stage. */
  units: z.array(packUnitSchema),
});
export type LessonPack = z.infer<typeof lessonPackSchema>;

/** One recording of a clip: a file in one voice. */
export const clipVariantSchema = z.object({
  /** Path under the audio folder, e.g. `clips/it/word/mano/normal.mp3`. */
  file: z.string().min(1),
  durationMs: z.number().int().nonnegative(),
  /** Hex SHA-256 of the file, so a changed clip gets a new cache entry. */
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  /** `placeholder` = a shared silent clip (tests only since S18). */
  source: z.enum(['tts', 'human', 'placeholder']),
  /** The TTS voice (`it-IT-PalmiraNeural`), or `human`. */
  voice: z.string().optional(),
  /** Set by the review page (`pnpm audio:review`); a regenerated clip starts `pending` again. */
  review: z.enum(['pending', 'ok', 'flagged']),
  /** The reviewer's note on a flagged clip. */
  note: z.string().optional(),
  /** Hash of what made the file (SSML, voice, vendor settings): unchanged → not regenerated. */
  genHash: z.string().optional(),
});
export type ClipVariant = z.infer<typeof clipVariantSchema>;

/**
 * One audio clip in `packages/audio-assets/manifest.json`: the primary voice, plus `variants`
 * in other voices for the kinds that alternate (words and sentences, see tools/audio/config.json).
 */
export const clipEntrySchema = clipVariantSchema.extend({
  variants: z.array(clipVariantSchema).optional(),
});
export type ClipEntry = z.infer<typeof clipEntrySchema>;

/** Every clip the child app can play, keyed by clip id (see core's `clips.ts`). */
export const audioManifestSchema = z.object({
  /** Goes up whenever a clip is added, removed or changed; the app re-downloads on a new version. */
  version: z.number().int().positive(),
  clips: z.record(z.string(), clipEntrySchema),
});
export type AudioManifest = z.infer<typeof audioManifestSchema>;
