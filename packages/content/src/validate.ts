/**
 * Content rules that a schema can't express: unique ids, resolving references,
 * syllables that spell the word, emoji present, allowed letters, no duplicate pairs.
 */
import { checkGraph, pairKey } from '@parole/core';
import type { CurriculumFileStage, LessonPack, UnitFile } from './schema';
import { computeStage, STAGE_KEYS, untaughtKeys } from './stage';
import { falseSwap } from './true-false';
import { unitDefs } from './units';

export interface ContentError {
  /** Where the problem is, e.g. `words[3]` or `relations.minimalPairs[2]`. */
  path: string;
  message: string;
}

const EMOJI = /\p{Extended_Pictographic}|⃣/u;

function hasEmoji(value: string): boolean {
  return EMOJI.test(value);
}

/** Returns every rule the pack breaks; an empty list means the pack is valid. */
export function validatePack(pack: LessonPack): ContentError[] {
  const errors: ContentError[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });
  const { language } = pack;
  const allowed = new Set([...language.alphabet, ...language.foreignLetters, ...language.vowels]);

  // Words
  const wordIds = new Set<string>();
  pack.words.forEach((w, i) => {
    const at = `words[${i}] "${w.id}"`;
    if (wordIds.has(w.id)) err(at, `duplicate word id "${w.id}"`);
    wordIds.add(w.id);
    if (w.syllables.join('') !== w.text) {
      err(at, `syllables "${w.syllables.join('-')}" don't spell "${w.text}"`);
    }
    if (w.syllables.some((s) => s.length === 0)) err(at, 'empty syllable');
    // Empty = no fitting picture (2026-12-16: better none than a wrong one, like "olio" 🫒):
    // the word then stays out of the picture games. Anything else must be a real emoji.
    if (w.emoji !== '' && !hasEmoji(w.emoji)) err(at, 'missing emoji');
    // A pictogram is only for a word with no emoji (emoji stay where they are, S22c). Related
    // forms may share one (nero/nera); the games never put two equal pictures side by side.
    if (w.pictogram !== undefined && w.emoji !== '') err(at, 'has both an emoji and a pictogram');
    if (w.text !== w.text.toLowerCase()) err(at, `text "${w.text}" must be lower case`);
    const bad = [...new Set(Array.from(w.text.toLowerCase()).filter((c) => !allowed.has(c)))];
    if (bad.length > 0 || w.text.length === 0) {
      err(at, `text "${w.text}" has letters not in the ${pack.lang} alphabet: ${bad.join(' ')}`);
    }
  });

  const ref = (path: string, wordId: string) => {
    if (!wordIds.has(wordId)) err(path, `unknown word id "${wordId}"`);
  };

  // Relations
  const pairKeys = new Set<string>();
  pack.relations.minimalPairs.forEach(([a, b], i) => {
    const at = `relations.minimalPairs[${i}]`;
    ref(at, a);
    ref(at, b);
    if (a === b) err(at, `pairs "${a}" with itself`);
    const key = [a, b].sort().join('|');
    if (pairKeys.has(key)) err(at, `duplicate minimal pair "${a}" / "${b}"`);
    pairKeys.add(key);
  });
  pack.relations.rhymeGroups.forEach((group, i) => {
    const at = `relations.rhymeGroups[${i}]`;
    for (const id of group) ref(at, id);
    if (new Set(group).size !== group.length) err(at, 'a word appears twice in the group');
  });
  pack.relations.doubles.forEach((d, i) => {
    const at = `relations.doubles[${i}]`;
    ref(at, d.correct);
    if (d.wrong === d.correct) err(at, `misspelling equals the word "${d.correct}"`);
    if (!hasEmoji(d.emoji)) err(at, 'missing emoji');
  });

  // Pair kinds and contrast pairs (S23)
  const kinds = language.confusionKinds;
  for (const key of Object.keys(kinds)) {
    const letters = key.toLowerCase().split('/');
    if (letters.some((l) => !language.alphabet.includes(l)))
      err(`language.confusionKinds "${key}"`, 'not two letters of the alphabet');
    else if (pairKey(letters[0] as string, letters[1] as string) !== key)
      err(
        `language.confusionKinds "${key}"`,
        `write it "${pairKey(letters[0] as string, letters[1] as string)}"`,
      );
  }
  for (const [letter, wordId] of Object.entries(language.shapeAnchors)) {
    const at = `language.shapeAnchors "${letter}"`;
    if (!(letter in language.shapeHints))
      err(at, `"${letter}" has no shape hint (not a mirror letter)`);
    const w = pack.words.find((x) => x.id === wordId);
    if (!w) err(at, `unknown word id "${wordId}"`);
    else if (!w.text.startsWith(letter)) err(at, `"${w.text}" doesn't start with ${letter}`);
  }
  const seenContrasts = new Set<string>();
  pack.relations.contrasts.forEach((c, i) => {
    const at = `relations.contrasts[${i}] "${c.words.join(' / ')}"`;
    if (kinds[c.pair] !== 'voicing') err(at, `"${c.pair}" is not a voicing pair in confusionKinds`);
    const unknown = c.words.filter((w) => !wordIds.has(w));
    if (unknown.length > 0) err(at, `not pack words: ${unknown.join(', ')} (real words only)`);
    const textOf = (w: string) => pack.words.find((x) => x.id === w)?.text.toLowerCase() ?? w;
    const [a, b] = c.words.map(textOf) as [string, string];
    if (a.length !== b.length) err(at, 'the two spellings differ in length');
    else {
      const diff = Array.from(a).flatMap((ch, j) => (ch === b[j] ? [] : [[ch, b[j] as string]]));
      const [d] = diff;
      if (diff.length !== 1 || !d || pairKey(d[0] as string, d[1] as string) !== c.pair)
        err(at, `must differ by one letter of the pair ${c.pair}`);
    }
    const key = [...c.words].sort().join('|');
    if (seenContrasts.has(key)) err(at, 'duplicate contrast pair');
    seenContrasts.add(key);
  });

  // Sentences
  const sentenceIds = new Set<string>();
  pack.sentences.forEach((s, i) => {
    const at = `sentences[${i}] "${s.id}"`;
    if (sentenceIds.has(s.id)) err(at, `duplicate sentence id "${s.id}"`);
    sentenceIds.add(s.id);
    if (!hasEmoji(s.emoji)) err(at, 'missing emoji');
    const tokens = new Set(s.text.toLowerCase().split(/[^\p{L}]+/u));
    for (const id of s.wordIds) {
      ref(at, id);
      if (wordIds.has(id) && !tokens.has(id)) err(at, `word "${id}" is not in the text`);
    }
    if (s.false) checkFalse(pack, s, at, ref, err);
  });

  // Letters
  const letterKeys = new Set<string>();
  pack.letters.forEach((l, i) => {
    const at = `letters[${i}] "${l.letter}"`;
    const key = `${l.letter}|${l.kind}`;
    if (letterKeys.has(key)) err(at, `duplicate ${l.kind} for "${l.letter}"`);
    letterKeys.add(key);
    if (!allowed.has(l.letter)) err(at, `"${l.letter}" is not in the ${pack.lang} alphabet`);
  });

  // Curriculum
  const stageIds = new Set<string>();
  pack.curriculum.forEach((st, i) => {
    const at = `curriculum[${i}] "${st.id}"`;
    if (stageIds.has(st.id)) err(at, `duplicate stage id "${st.id}"`);
    stageIds.add(st.id);
  });
  const stageOrder = new Map(pack.curriculum.map((st) => [st.id, st.order]));
  pack.words.forEach((w, i) => {
    if (w.stage !== null && !stageIds.has(w.stage)) {
      err(`words[${i}] "${w.id}"`, `unknown stage "${w.stage}"`);
    }
  });
  if (pack.curriculum.length > 0) checkStages(pack, stageOrder, err);
  checkUnits(pack, err);

  return errors;
}

/**
 * The two curriculum files agree: every stage lists known units, and every unit sits in
 * exactly one stage.
 */
export function validateCurriculumFiles(
  stages: readonly CurriculumFileStage[],
  units: readonly UnitFile[],
): ContentError[] {
  const errors: ContentError[] = [];
  const known = new Set(units.map((u) => u.id));
  const seen = new Map<string, string>();
  for (const st of stages) {
    for (const id of st.units) {
      const at = `curriculum "${st.id}"`;
      if (!known.has(id)) errors.push({ path: at, message: `unknown unit "${id}"` });
      const other = seen.get(id);
      if (other) errors.push({ path: at, message: `unit "${id}" is also in stage "${other}"` });
      seen.set(id, st.id);
    }
  }
  for (const u of units) {
    if (!seen.has(u.id)) errors.push({ path: `units "${u.id}"`, message: 'is in no stage' });
  }
  return errors;
}

/**
 * The unit graph has no cycle and no prerequisite later in the default order, and the default
 * order walks the stages in their order (so the default order gives the old stages back).
 */
function checkUnits(pack: LessonPack, err: (path: string, message: string) => void): void {
  for (const message of checkGraph(unitDefs(pack))) err('units', message);
  const stageOrder = new Map(pack.curriculum.map((st) => [st.id, st.order]));
  let last = Number.NEGATIVE_INFINITY;
  for (const u of pack.units) {
    const order = stageOrder.get(u.stage) ?? Number.NEGATIVE_INFINITY;
    if (order < last) {
      err(
        `units "${u.id}"`,
        `default order puts it after a unit of a later stage than "${u.stage}"`,
      );
    }
    last = Math.max(last, order);
  }
}

/**
 * Units with fewer than `min` words in the bank (empty units are skipped by sessions; these
 * want words in a later word-bank review). Unit id → word count, in default order.
 */
export function thinUnits(pack: LessonPack, min: number): { id: string; words: number }[] {
  const byUnit = new Map<string, number>(pack.units.map((u) => [u.id, 0]));
  for (const w of pack.words) {
    const st = pack.curriculum.find((s) => s.id === w.stage);
    if (!st) continue;
    // A word belongs to the latest unit of its stage that it needs.
    for (const unit of lastUnits(w.text, pack, st.units)) {
      byUnit.set(unit, (byUnit.get(unit) ?? 0) + 1);
    }
  }
  return pack.units
    .map((u) => ({ id: u.id, words: byUnit.get(u.id) ?? 0 }))
    .filter((u) => u.words < min);
}

/** The units of `stageUnits` that the text needs. */
function lastUnits(text: string, pack: LessonPack, stageUnits: readonly string[]): string[] {
  const keys = new Set(text.split(/[^\p{L}]+/u).flatMap((t) => STAGE_KEYS[pack.lang](t)));
  return pack.units
    .filter((u) => stageUnits.includes(u.id))
    .filter((u) => [...u.letters, ...u.patterns].some((k) => keys.has(k)))
    .map((u) => u.id);
}

/**
 * S25: a false variant changes exactly one word, the word the picture shows, into a bank word
 * with another picture; its own words resolve and are in its text.
 */
function checkFalse(
  pack: LessonPack,
  s: LessonPack['sentences'][number],
  at: string,
  ref: (path: string, id: string) => void,
  err: (path: string, message: string) => void,
): void {
  const f = s.false;
  if (!f) return;
  const fat = `${at}.false`;
  const tokens = new Set(f.text.toLowerCase().split(/[^\p{L}]+/u));
  for (const id of f.wordIds) {
    ref(fat, id);
    if (!tokens.has(id)) err(fat, `word "${id}" is not in the text`);
  }
  const swap = falseSwap(s);
  if (!swap) {
    err(fat, 'must differ from the sentence in exactly one word');
    return;
  }
  const word = (key: string) => pack.words.find((w) => w.id === key);
  const shown = word(swap.trueKey);
  // A bank word drawn with a pictogram (ciliegie) stands for the sentence's emoji.
  if (!shown || (shown.emoji !== s.emoji && shown.pictogram === undefined)) {
    err(fat, `changes "${swap.shown}", which is not the word the picture ${s.emoji} shows`);
  }
  const swapped = word(swap.falseKey);
  if (!swapped || !f.wordIds.includes(swapped.id)) {
    err(fat, `"${swap.swapped}" must be a bank word listed in its wordIds`);
  } else if (swapped.emoji === s.emoji) {
    err(fat, `"${swap.swapped}" has the same picture as the sentence`);
  }
}

/** Stored stages equal computed ones, sentences only use earlier words, stages are full enough. */
function checkStages(
  pack: LessonPack,
  stageOrder: Map<string, number>,
  err: (path: string, message: string) => void,
): void {
  const { curriculum, lang } = pack;
  const wordStage = new Map(pack.words.map((w) => [w.id, w.stage]));
  const staged = (text: string, at: string, stored: string | null) => {
    const computed = computeStage({ text }, curriculum, lang);
    if (computed === null) {
      const missing = text.split(/[^\p{L}]+/u).flatMap((t) => untaughtKeys(t, curriculum, lang));
      err(at, `can't be staged: no stage teaches ${[...new Set(missing)].join(' ')}`);
    } else if (stored !== computed) {
      err(at, `stage is "${stored}" but should be "${computed}" (run pnpm content:stages)`);
    }
  };

  pack.words.forEach((w, i) => {
    staged(w.text, `words[${i}] "${w.id}"`, w.stage);
  });
  pack.sentences.forEach((s, i) => {
    const at = `sentences[${i}] "${s.id}"`;
    if (s.stage !== null && !stageOrder.has(s.stage)) err(at, `unknown stage "${s.stage}"`);
    staged(s.text, at, s.stage);
    const own = stageOrder.get(s.stage ?? '') ?? Number.POSITIVE_INFINITY;
    for (const id of s.wordIds) {
      const ws = wordStage.get(id);
      if (ws && (stageOrder.get(ws) ?? 0) > own) {
        err(at, `word "${id}" (stage "${ws}") comes after the sentence's stage "${s.stage}"`);
      }
    }
    if (s.false) {
      // S25: both sentences must be readable at the sentence's stage.
      const fat = `${at}.false`;
      const fs = computeStage({ text: s.false.text }, curriculum, lang);
      if (fs === null || (stageOrder.get(fs) ?? 0) > own) {
        err(fat, `is readable only at "${fs}", after the sentence's stage "${s.stage}"`);
      }
      for (const id of s.false.wordIds) {
        const ws = wordStage.get(id);
        if (ws && (stageOrder.get(ws) ?? 0) > own) {
          err(fat, `word "${id}" (stage "${ws}") comes after the sentence's stage "${s.stage}"`);
        }
      }
    }
  });

  for (const st of curriculum) {
    const words = pack.words.filter((w) => w.stage === st.id).length;
    if (st.minWords !== undefined && words < st.minWords) {
      err(`curriculum "${st.id}"`, `has ${words} words, needs at least ${st.minWords}`);
    }
    const sentences = pack.sentences.filter((s) => s.stage === st.id).length;
    if (st.minSentences !== undefined && sentences < st.minSentences) {
      err(`curriculum "${st.id}"`, `has ${sentences} sentences, needs at least ${st.minSentences}`);
    }
  }
}

/** One line per error, for terminals and CI logs. */
export function formatErrors(lang: string, errors: readonly ContentError[]): string {
  return errors.map((e) => `  [${lang}] ${e.path}: ${e.message}`).join('\n');
}
