/**
 * Italian spelling → IPA (S22b), for the voice: the generator says new syllables through IPA,
 * because a lone syllable in plain text can come out as letter names ("gna" → "gi enne a",
 * parents 2026-12-18; "ra" → "erre a" in S18). Italian spelling is regular enough for this,
 * except what the spelling doesn't show: stress, open or closed E/O (closed unless written è/ò),
 * voiced S between vowels, and Z (TS or DZ): callers leave syllables with a Z in plain text.
 */
const VOWEL_IPA: Record<string, string> = {
  a: 'a',
  à: 'a',
  e: 'e',
  é: 'e',
  è: 'ɛ',
  i: 'i',
  ì: 'i',
  í: 'i',
  o: 'o',
  ó: 'o',
  ò: 'ɔ',
  u: 'u',
  ù: 'u',
  ú: 'u',
};
const FRONT = /^[eèéiìí]/;
const VOICED = /^[bdglmnrv]/;
const isVowel = (ch: string | undefined) => ch !== undefined && ch in VOWEL_IPA;

/** The IPA of an Italian word or syllable, without stress marks. */
export function italianIpa(text: string): string {
  const t = text.toLowerCase();
  let out = '';
  let i = 0;
  while (i < t.length) {
    const c = t[i] as string;
    const rest = t.slice(i + 1);
    const next = t[i + 1];
    // A soft C/G/SC/GL before I + vowel: the I only softens the letter (cia, gio, scia, glia).
    const silentI = (at: number) => t[at] === 'i' && isVowel(t[at + 1]);
    if (c === 'c') {
      if (next === 'h') {
        out += 'k';
        i += 2;
      } else if (next !== undefined && FRONT.test(next)) {
        out += 'tʃ';
        i += silentI(i + 1) ? 2 : 1;
      } else {
        out += 'k';
        i += 1;
      }
      continue;
    }
    if (c === 'g') {
      if (next === 'h') {
        out += 'ɡ';
        i += 2;
      } else if (next === 'n') {
        out += 'ɲ';
        i += 2;
      } else if (next === 'l' && t[i + 2] === 'i') {
        out += 'ʎ';
        i += silentI(i + 2) ? 3 : 2;
      } else if (next === 'u' && isVowel(t[i + 2])) {
        out += 'ɡw';
        i += 2;
      } else if (next !== undefined && FRONT.test(next)) {
        out += 'dʒ';
        i += silentI(i + 1) ? 2 : 1;
      } else {
        out += 'ɡ';
        i += 1;
      }
      continue;
    }
    if (c === 's' && next === 'c' && t[i + 2] !== undefined && FRONT.test(t[i + 2] as string)) {
      out += 'ʃ';
      i += silentI(i + 2) ? 3 : 2;
      continue;
    }
    if (c === 'q' && next === 'u') {
      out += 'kw';
      i += 2;
      continue;
    }
    if (c === 's') {
      out += VOICED.test(rest) ? 'z' : 's';
      i += 1;
      continue;
    }
    if (c === 'h') {
      i += 1; // silent
      continue;
    }
    if (c === 'i' || c === 'u') {
      // A glide before a vowel (pia → pja, buo → bwo) or after a strong one (mai → maj, but
      // iu → ju: the U is the syllable's vowel).
      const before = t[i - 1];
      const afterStrong = isVowel(before) && before !== 'i' && before !== 'u';
      const glide = isVowel(next) || (afterStrong && !isVowel(next));
      out += glide ? (c === 'i' ? 'j' : 'w') : c;
      i += 1;
      continue;
    }
    if (c === 'z') {
      out += 'ts';
      i += 1;
      continue;
    }
    out += VOWEL_IPA[c] ?? c;
    i += 1;
  }
  return out;
}
