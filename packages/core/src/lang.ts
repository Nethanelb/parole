/**
 * Language helpers. `LanguageRules` mirrors the part of content's `LanguageConfig`
 * that core needs, so a full `LanguageConfig` can be passed straight in.
 */

export interface LanguageRules {
  /** Lower case, accented forms included. */
  vowels: readonly string[];
  /** Letters whose sounds are easy to mix up, lower case, e.g. ["m", "n"]. */
  confusablePairs: readonly (readonly [string, string])[];
  /** The kind of each pair (S23), keyed by `pairKey`: voicing (P/B), mirror (b/d) or other. */
  confusionKinds?: Readonly<Record<string, 'voicing' | 'mirror' | 'other'>>;
  /** Letters that only appear in loanwords (Italian: j k w x y), lower case. */
  foreignLetters?: readonly string[];
  /**
   * Regular expressions (sources, matched on lower case) for spellings where letters and sounds
   * are not one to one, e.g. Italian "c[ei]" (soft C), "gn", or "(.)\\1" (a double letter).
   */
  complexSpellings?: readonly string[];
  /** Consonants never followed straight by a vowel (Italian q is always "qu"). */
  noOpenSyllables?: readonly string[];
}

export type LetterKind = 'vowel' | 'consonant' | 'other';

/** A run of characters of one kind: what `<ColoredWord>` colours. */
export interface ColoredSegment {
  text: string;
  kind: LetterKind;
}

const LETTER = /\p{L}/u;

/** True if `ch` (one character, any case) is a vowel in the language. */
export function isVowel(ch: string, cfg: LanguageRules): boolean {
  return cfg.vowels.includes(ch.toLowerCase());
}

/** Vowel, consonant, or anything else (apostrophes, spaces, punctuation). */
export function letterKind(ch: string, cfg: LanguageRules): LetterKind {
  if (!LETTER.test(ch)) return 'other';
  return isVowel(ch, cfg) ? 'vowel' : 'consonant';
}

/** The letters `letter` is easily confused with, lower case, in config order. */
export function confusableOf(letter: string, cfg: LanguageRules): string[] {
  const l = letter.toLowerCase();
  const out: string[] = [];
  for (const [a, b] of cfg.confusablePairs) {
    if (a === l && !out.includes(b)) out.push(b);
    if (b === l && !out.includes(a)) out.push(a);
  }
  return out;
}

/** Splits text into runs of vowels, consonants and other characters, keeping the original case. */
export function splitColored(text: string, cfg: LanguageRules): ColoredSegment[] {
  const out: ColoredSegment[] = [];
  for (const ch of text) {
    const kind = letterKind(ch, cfg);
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += ch;
    else out.push({ text: ch, kind });
  }
  return out;
}

/** The key for a confusion pair: both letters upper case, sorted, e.g. ("n", "m") → "M/N". */
export function pairKey(a: string, b: string): string {
  return [a.toUpperCase(), b.toUpperCase()].sort().join('/');
}

/**
 * True when every letter of `word` stands for exactly one sound of its own, so the word can be
 * said sound by sound (Il robot parla): only letters, no foreign letters and none of the
 * language's `complexSpellings`. Length limits are the game's business.
 */
export function isSimplyDecodable(word: string, cfg: LanguageRules): boolean {
  const lower = word.toLowerCase();
  if (lower.length === 0) return false;
  for (const ch of lower) {
    if (!LETTER.test(ch) || cfg.foreignLetters?.includes(ch)) return false;
  }
  return !(cfg.complexSpellings ?? []).some((src) => new RegExp(src, 'u').test(lower));
}

/** A consonant followed by a vowel: the syllables of the Italian method (ma me mi mo mu). */
export interface OpenSyllable {
  consonant: string;
  vowel: string;
  /** Lower case, e.g. "ma". */
  text: string;
}

/** The plain vowels (no accents), in config order. */
export function plainVowels(cfg: LanguageRules): string[] {
  return cfg.vowels.filter((v) => v.normalize('NFD').length === 1);
}

/**
 * Every consonant + plain vowel pair, for the consonants among `letters` that have a sound
 * (in their order, no duplicates), except the language's `noOpenSyllables`.
 */
export function openSyllables(
  letters: readonly { letter: string; kind: string }[],
  cfg: LanguageRules,
): OpenSyllable[] {
  const vowels = plainVowels(cfg);
  const consonants: string[] = [];
  for (const l of letters) {
    const c = l.letter.toLowerCase();
    if (l.kind !== 'sound' || letterKind(c, cfg) !== 'consonant') continue;
    if (cfg.noOpenSyllables?.includes(c) || consonants.includes(c)) continue;
    consonants.push(c);
  }
  return consonants.flatMap((consonant) =>
    vowels.map((vowel) => ({ consonant, vowel, text: consonant + vowel })),
  );
}
