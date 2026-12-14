export interface ColoredWordProps {
  text: string;
  /** BCP 47 language code of the word, e.g. "it". */
  lang: string;
  /** Language rule for vowels; comes from core's language config. */
  isVowel: (letter: string) => boolean;
}

const LETTER = /\p{L}/u;

/** Splits a word into letters: vowels and consonants get their two fixed colours. */
export function letterKinds(
  text: string,
  isVowel: (letter: string) => boolean,
): { ch: string; kind: 'vow' | 'con' | 'other' }[] {
  return Array.from(text).map((ch) => ({
    ch,
    kind: LETTER.test(ch) ? (isVowel(ch) ? 'vow' : 'con') : 'other',
  }));
}

export function ColoredWord({ text, lang, isVowel }: ColoredWordProps) {
  return (
    <span class="p-word" lang={lang}>
      <span class="p-sr">{text}</span>
      {letterKinds(text, isVowel).map(({ ch, kind }, i) => (
        // Letters never reorder, so the index is a stable key.
        <span key={i} class={kind === 'other' ? undefined : `p-${kind}`} aria-hidden="true">
          {ch}
        </span>
      ))}
    </span>
  );
}
