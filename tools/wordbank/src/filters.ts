/**
 * The word-bank filters (S22b). Each returns why a candidate is dropped, or undefined when it
 * passes. A dropped word is listed in the import report, never silently lost.
 */
import type { LanguageConfig } from '@parole/content';

export const MIN_LETTERS = 2;
export const MAX_LETTERS = 10;

export type DropReason =
  | 'letters'
  | 'length'
  | 'foreign'
  | 'denied'
  | 'duplicate'
  | 'accent-twin'
  | 'hand-made'
  | 'unplaceable'
  | 'vowels-only'
  | 'unsure-syllables';

export interface Drop {
  text: string;
  reason: DropReason;
  detail?: string;
}

/** Lower-case letters of the language only (accented vowels allowed): no capitals, no digits. */
export function badLetters(text: string, lang: LanguageConfig): string | undefined {
  const allowed = new Set([...lang.alphabet, ...lang.vowels]);
  const bad = [...new Set([...text].filter((c) => !allowed.has(c)))];
  return bad.length > 0 ? `not allowed: ${bad.join(' ')}` : undefined;
}

/** Between `MIN_LETTERS` and `MAX_LETTERS` letters. */
export function badLength(text: string): string | undefined {
  const n = [...text].length;
  return n < MIN_LETTERS || n > MAX_LETTERS ? `${n} letters` : undefined;
}

/**
 * Loanwords: letters the language only uses in borrowed words (Italian j k w x y), or an
 * ending Italian words don't have (Italian words end in a vowel, or L N R: il, per, con).
 */
export function looksForeign(text: string, lang: LanguageConfig): string | undefined {
  const foreign = [...text].filter((c) => lang.foreignLetters.includes(c));
  if (foreign.length > 0) return `foreign letters: ${[...new Set(foreign)].join(' ')}`;
  if (lang.code === 'it') {
    const last = text.at(-1) ?? '';
    if (!lang.vowels.includes(last) && !'lnr'.includes(last)) return `ends in "${last}"`;
  }
  return undefined;
}

/** On the deny list (topics not for a child, or flagged by the parents). */
export function denied(text: string, deny: ReadonlySet<string>): string | undefined {
  return deny.has(text) ? 'on the deny list' : undefined;
}

/**
 * Parses a word-list file: one entry per line, `#` starts a comment, blank lines skipped.
 * Returns the trimmed lines (a line may hold more than the word: see the callers).
 */
export function parseList(source: string): string[] {
  return source
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*/, '').trim())
    .filter((l) => l.length > 0);
}

/** `word = syl-la-bles` lines (the settled splits). */
export function parseSyllables(source: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const line of parseList(source)) {
    const [word, split] = line.split('=').map((s) => s.trim());
    if (word && split) out.set(word, split.split('-'));
  }
  return out;
}

/** `word emoji` lines (the curated pictures). */
export function parsePictures(source: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of parseList(source)) {
    const [word, ...rest] = line.split(/\s+/);
    if (word && rest.length > 0) out.set(word, rest.join(''));
  }
  return out;
}

/** The word without accents: "lì" → "li". */
export function plainText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
}

/**
 * An accented word whose plain spelling is another word of the bank ("lì" and "li", "metà" and
 * "meta"): in a dictation she hears one and can't know which is meant, so the accented one waits.
 */
export function accentTwin(text: string, others: ReadonlySet<string>): string | undefined {
  const plain = plainText(text);
  return plain !== text && others.has(plain) ? `sounds like "${plain}"` : undefined;
}
