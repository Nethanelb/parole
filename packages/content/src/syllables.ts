/**
 * Italian syllables by rule (S22b), as a first-grade class splits words:
 * - a single consonant goes with the next vowel (ma-no);
 * - double consonants split (pal-la, ac-qua);
 * - S + consonants starts the next syllable (pa-sta, fi-ne-stra, ma-sche-ra);
 * - a consonant + L/R starts it too (li-bro, so-pra), except TL/DL (at-le-ta);
 * - any other pair splits (al-be-ro, den-te, cam-po);
 * - CH GH GN QU stay together, and the I of CIA GIO SCIA GLIA only softens the letter;
 * - vowels: I/U next to A E O make one syllable (fio-re, cuo-re, zai-no), A E O next to each other
 *   split (le-o-ne), and an I or U between two vowels starts the next syllable (ma-ia-le, a-iuo-la).
 *
 * Stress decides some vowel groups and isn't written: "zio" is zi-o but "olio" is o-lio, "pausa"
 * pau-sa but "paura" pa-u-ra. `syllabify` marks such words `certain: false` with the reason;
 * the word-bank tool takes a settled split from its overrides file or lists the word for the
 * parents. Accented vowels carry the stress, so they are settled (giù, papà).
 */

const STRONG = new Set([...'aeoàèéòóìíùú']);
const WEAK = new Set([...'iu']);
const VOWELS = new Set([...STRONG, ...WEAK]);
/** Consonants that start a syllable together with a following L or R (TL and DL do not). */
const BEFORE_LIQUID = new Set([...'pbcgfv']);
const BEFORE_R = new Set([...'td']);

export interface Syllabified {
  syllables: string[];
  /** False when stress could change the split; `why` says which vowel group. */
  certain: boolean;
  why?: string;
}

const isVowel = (ch: string | undefined): boolean => ch !== undefined && VOWELS.has(ch);

/** A consonant string that can start an Italian syllable (in the middle of a word). */
function isOnset(cs: string): boolean {
  if (cs.length === 0) return true;
  if (/^(ch|gh|gn|gl|qu|gu)$/.test(cs)) return true;
  if (cs.length === 1) return true;
  if (cs[0] === cs[1]) return false; // a double never starts a syllable
  if (cs[0] === 's') return cs.length === 2 || isOnset(cs.slice(1)) || /^s(ch|gh)$/.test(cs);
  if (cs.length === 2) {
    const [a, b] = [cs[0] as string, cs[1] as string];
    if (b === 'r') return BEFORE_LIQUID.has(a) || BEFORE_R.has(a);
    if (b === 'l') return BEFORE_LIQUID.has(a);
    if (b === 'h') return a === 'c' || a === 'g';
  }
  if (cs.length === 3 && /^(ch|gh)[lr]$/.test(cs)) return true; // rare (chr-)
  return false;
}

/** Splits a run of consonants between two vowels: the longest ending that is an onset goes on. */
function splitConsonants(cs: string): [coda: string, onset: string] {
  for (let j = 0; j < cs.length; j++) {
    if (isOnset(cs.slice(j))) return [cs.slice(0, j), cs.slice(j)];
  }
  return [cs, ''];
}

/**
 * Marks letters that are not a vowel sound of their own: the U of QU and GU before a vowel, and
 * the I of CI GI SCI GLI before a vowel (cia, gio, scia, glia). They stay with the consonant.
 */
function glides(text: string): boolean[] {
  const out = Array.from({ length: text.length }, () => false);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const prev = text[i - 1];
    const next = text[i + 1];
    if (!isVowel(next)) continue;
    if (ch === 'u' && (prev === 'q' || (prev === 'g' && next !== 'i' && next !== 'ì')))
      out[i] = true;
    if (ch === 'i' && (prev === 'c' || prev === 'g' || (prev === 'l' && text[i - 2] === 'g')))
      out[i] = true;
  }
  return out;
}

interface Piece {
  /** Index range of the vowel nucleus (glides excluded) in the word. */
  start: number;
  end: number;
}

/** Italian syllables of a lower-case word, with how sure the rule is. */
export function syllabify(word: string): Syllabified {
  const text = word.toLowerCase();
  const glide = glides(text);
  const vowelAt = (i: number) => isVowel(text[i]) && !glide[i];
  const doubts: string[] = [];

  // 1. Vowel nuclei.
  const nuclei: Piece[] = [];
  let i = 0;
  while (i < text.length) {
    if (!vowelAt(i)) {
      i++;
      continue;
    }
    let j = i;
    while (j < text.length && vowelAt(j)) j++;
    nuclei.push(...splitVowels(text, i, j, doubts));
    i = j;
  }
  if (nuclei.length === 0) return { syllables: [text], certain: true };

  // 2. Consonants between nuclei.
  const cuts: number[] = [];
  for (let n = 1; n < nuclei.length; n++) {
    const from = (nuclei[n - 1] as Piece).end;
    const to = (nuclei[n] as Piece).start;
    const between = text.slice(from, to);
    if (between === '') {
      cuts.push(from);
      continue;
    }
    // A glide (QU, GU, CI…) belongs with the consonant before it: split on the consonants only.
    const consonants = between.replace(/[iu]$/, (g, off: number) => (glide[from + off] ? '' : g));
    const [coda] = splitConsonants(consonants);
    if (coda === '' && between.startsWith('h') && from > 0) doubts.push(`h between vowels`);
    cuts.push(from + coda.length);
  }

  const syllables: string[] = [];
  let last = 0;
  for (const c of cuts) {
    syllables.push(text.slice(last, c));
    last = c;
  }
  syllables.push(text.slice(last));
  return doubts.length > 0
    ? { syllables, certain: false, why: [...new Set(doubts)].join('; ') }
    : { syllables, certain: true };
}

/**
 * Splits one run of vowels [from, to) into nuclei. A strong vowel takes a weak one on either side;
 * two strong vowels split; a weak vowel followed by a vowel starts a new nucleus (ma-ia-le).
 * Records a doubt where unwritten stress could make a hiatus.
 */
function splitVowels(text: string, from: number, to: number, doubts: string[]): Piece[] {
  const out: Piece[] = [];
  let cur: Piece | undefined;
  let strong = false;
  for (let k = from; k < to; k++) {
    const isStrong = STRONG.has(text[k] as string);
    // A weak vowel before another vowel starts a nucleus (ma-ia-le, bu-io), unless it follows a
    // glide-like weak vowel itself (a-iuo-la).
    const startsNew =
      cur === undefined ||
      (isStrong && strong) ||
      (!isStrong && k + 1 < to && (strong || cur.start === from));
    if (startsNew || cur === undefined) {
      if (cur) out.push(cur);
      cur = { start: k, end: k + 1 };
      strong = isStrong;
    } else {
      cur.end = k + 1;
      strong = strong || isStrong;
    }
  }
  if (cur) out.push(cur);

  for (const n of out) {
    const group = text.slice(n.start, n.end);
    if (group.length < 2) continue;
    const before = text.slice(0, n.start);
    const atEnd = n.end === text.length;
    const first = group[0] as string;
    const second = group[1] as string;
    // A written accent settles the stress (più, giù).
    if (/[àèéìíòóùú]/.test(group)) continue;
    if (WEAK.has(first) && STRONG.has(second)) {
      // After a vowel it is the start of a syllable (bu-io, gio-ia); a final triphthong is one
      // syllable (miei, buoi).
      if (/[aeiou]$/.test(before) || (group.length >= 3 && WEAK.has(group.at(-1) as string)))
        continue;
      // fio-re and oc-chio are sure; zi-o, o-lio, du-e at the end depend on stress, and so does
      // a group after two consonants (tri-an-go-lo).
      if (atEnd && !/[cg]h$/.test(before)) doubts.push(`"${group}" at the end`);
      else if (/[pbtdcgfv][rl]$/.test(before)) doubts.push(`"${group}" after a consonant group`);
    } else if (STRONG.has(first) && second === 'u' && n.start > 0 && !atEnd) {
      // pau-sa or pa-u-ra (zai-no is the school's split, so A/E/O + I are sure).
      doubts.push(`"${group}" in the middle`);
    } else if (WEAK.has(first) && WEAK.has(second) && atEnd) {
      doubts.push(`"${group}" at the end`);
    }
  }
  return out;
}
