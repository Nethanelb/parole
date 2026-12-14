/**
 * Content rules that a schema can't express: unique ids, resolving references,
 * syllables that spell the word, emoji present, allowed letters, no duplicate pairs.
 */
import type { LessonPack } from './schema';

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
    if (!hasEmoji(w.emoji)) err(at, 'missing emoji');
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
  pack.words.forEach((w, i) => {
    if (w.stage !== null && !stageIds.has(w.stage)) {
      err(`words[${i}] "${w.id}"`, `unknown stage "${w.stage}"`);
    }
  });

  return errors;
}

/** One line per error, for terminals and CI logs. */
export function formatErrors(lang: string, errors: readonly ContentError[]): string {
  return errors.map((e) => `  [${lang}] ${e.path}: ${e.message}`).join('\n');
}
