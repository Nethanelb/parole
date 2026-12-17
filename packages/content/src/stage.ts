/**
 * Works out the curriculum stage at which a word (or sentence) becomes readable.
 *
 * A language's `stageKeys` turns a word into the letters and patterns it needs
 * (`"chiave"` → `chi a v e`). Each curriculum stage teaches some of those keys in
 * `letters` and `patterns`; a word's stage is the first stage by which all of its
 * keys have been taught.
 */
import type { LanguageCode } from '@parole/core';
import type { CurriculumStage } from './schema';

/** Pattern key for two identical consonants in a row (palla, occhio, acqua). */
export const DOUBLE = 'double';
/**
 * Pattern key for two different consonants that start a syllable together: a consonant + R/L
 * or S + a consonant (treno, libro, stella, pesca).
 */
export const CLUSTER = 'cluster';
/**
 * Pattern key for a consonant that closes a syllable before another consonant: sillabe
 * inverse, lettere ponte (al-be-ro, den-te, cam-po).
 */
export const INVERSE = 'inverse';

const IT_VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const FRONT = new Set(['e', 'i']);
/** Consonants that start a syllable together with a following R or L (tr, pl…). */
const BEFORE_LIQUID = new Set(['p', 'b', 't', 'd', 'c', 'g', 'f', 'v']);

/** Two consonant graphemes that start a syllable together (treno, stella), not a sillaba inversa. */
function isOnsetCluster(first: string, second: string): boolean {
  if (first === 's') return true;
  return BEFORE_LIQUID.has(first) && (second === 'r' || second === 'l');
}

/** Lower case, accents removed: "papà" → "papa". */
function plain(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

/**
 * Splits an Italian word into graphemes: vowels, single consonants and the
 * digraphs CH GH GN, GL before I, SC before E/I, QU.
 */
function italianGraphemes(text: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i] as string;
    const n = text[i + 1] ?? '';
    const nn = text[i + 2] ?? '';
    let g = c;
    if ((c === 'c' || c === 'g') && n === 'h') g = c + n;
    else if (c === 'g' && n === 'n') g = 'gn';
    else if (c === 'g' && n === 'l' && nn === 'i') g = 'gl';
    else if (c === 's' && n === 'c' && FRONT.has(nn)) g = 'sc';
    else if (c === 'q' && n === 'u') g = 'qu';
    out.push(g);
    i += g === 'qu' ? 1 : g.length; // the U of QU is still read as a vowel
  }
  return out;
}

/** The letters and patterns an Italian word needs, in reading order. */
export function italianStageKeys(text: string): string[] {
  const gs = italianGraphemes(plain(text));
  const keys: string[] = [];
  gs.forEach((g, i) => {
    const next = gs[i + 1] ?? '';
    if (IT_VOWELS.has(g)) {
      keys.push(g);
      return;
    }
    const vowelNext = IT_VOWELS.has(next) ? next : '';
    if (g === 'ch' || g === 'gh' || g === 'sc') keys.push(g + vowelNext);
    else if (g === 'gl') keys.push('gli');
    else if (g === 'c' || g === 'g') {
      // CI/GI + a vowel is its own spelling (ciao, giallo): the I only softens the letter.
      const after = gs[i + 2] ?? '';
      keys.push(vowelNext === 'i' && IT_VOWELS.has(after) ? g + vowelNext + after : g + vowelNext);
    } else keys.push(g);

    if (next === '' || vowelNext) return;
    // Two consonant graphemes in a row: a double (cc, cch, cq), a cluster or a sillaba inversa.
    const isDouble = next.startsWith(g) || (g === 'c' && next === 'qu');
    keys.push(isDouble ? DOUBLE : isOnsetCluster(g, next) ? CLUSTER : INVERSE);
  });
  return keys;
}

/** How to read the keys out of a word, per language. */
export const STAGE_KEYS: Record<LanguageCode, (text: string) => string[]> = {
  it: italianStageKeys,
};

/** Key → order of the stage that teaches it. */
function taughtAt(curriculum: readonly CurriculumStage[]): Map<string, CurriculumStage> {
  const map = new Map<string, CurriculumStage>();
  for (const st of [...curriculum].sort((a, b) => a.order - b.order)) {
    for (const k of [...st.letters, ...st.patterns]) if (!map.has(k)) map.set(k, st);
  }
  return map;
}

/** Keys the word needs that no stage teaches (empty when the word can be staged). */
export function untaughtKeys(
  text: string,
  curriculum: readonly CurriculumStage[],
  lang: LanguageCode = 'it',
): string[] {
  const taught = taughtAt(curriculum);
  return [...new Set(STAGE_KEYS[lang](text).filter((k) => !taught.has(k)))];
}

/**
 * The id of the first stage at which every letter and pattern in `text` has been
 * taught, or null if some key is not in the curriculum. Several words (a sentence)
 * get the latest stage any of them needs.
 */
export function computeStage(
  word: { text: string },
  curriculum: readonly CurriculumStage[],
  lang: LanguageCode = 'it',
): string | null {
  const taught = taughtAt(curriculum);
  let latest: CurriculumStage | undefined;
  for (const token of word.text.split(/[^\p{L}]+/u)) {
    for (const key of STAGE_KEYS[lang](token)) {
      const st = taught.get(key);
      if (!st) return null;
      if (!latest || st.order > latest.order) latest = st;
    }
  }
  return latest?.id ?? null;
}
