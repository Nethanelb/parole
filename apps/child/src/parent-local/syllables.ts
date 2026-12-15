/**
 * A first guess at the syllables of an Italian word, for the notebook-word form (the parents
 * can correct it). Rules of thumb: a single consonant goes with the next vowel (ca-sa); two
 * consonants split (pal-la, por-ta) unless they start a syllable together (s + consonant,
 * consonant + l or r, and the digraphs ch gh gn gl sc); vowels next to each other stay together.
 * Other languages will need their own rules.
 */
const VOWELS = /[aeiouàèéìíòóùú]/;
const ONSET_PAIRS = /^(s[bcdfgklmnpqrstvz]|[bcdfgkptv][lr]|ch|gh|gn|gl|sc|qu)$/;

export function suggestSyllables(word: string): string[] {
  const w = word.trim().toLowerCase();
  const isVowel = (ch: string | undefined) => ch !== undefined && VOWELS.test(ch);
  const out: string[] = [];
  let start = 0;
  let i = 0;
  // Skip the consonants before the first vowel.
  while (i < w.length && !isVowel(w[i])) i++;
  while (i < w.length) {
    while (i < w.length && isVowel(w[i])) i++; // the vowel group
    let j = i;
    while (j < w.length && !isVowel(w[j])) j++; // the consonants after it
    if (j >= w.length) break; // no more vowels: the rest belongs to this syllable
    const cluster = w.slice(i, j);
    let cut: number;
    if (cluster.length <= 1) cut = i;
    else if (cluster.length === 2) cut = ONSET_PAIRS.test(cluster) ? i : i + 1;
    else {
      // Three or more: keep the longest ending that can start a syllable (in-ve-rno → in-ver-no).
      const tail2 = cluster.slice(-2);
      const tail3 = cluster.slice(-3);
      if (/^s[bcdfgkptv][lr]$|^sch$|^sgh$/.test(tail3)) cut = j - 3;
      else cut = ONSET_PAIRS.test(tail2) ? j - 2 : j - 1;
    }
    out.push(w.slice(start, cut));
    start = cut;
    i = j;
  }
  out.push(w.slice(start));
  return out.filter((s) => s.length > 0);
}
