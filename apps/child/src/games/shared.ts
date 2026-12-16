/** Small helpers the games share. Pure, except `useShake` (a Preact hook). */
import { type LessonPack, loadLanguage, type Word } from '@parole/content';
import type { PackWord } from '@parole/core';
import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * `eligible` gets core's `PackWord`s; at run time they are the pack's full `Word`s.
 * This narrows them so a game can read the text, syllables and emoji.
 */
export function isWord(w: PackWord): w is Word {
  return 'text' in w && 'syllables' in w && 'emoji' in w;
}

/** A picture with its word under it (Quale parola, Fai rima). */
export interface PictureChoice {
  id: string;
  emoji: string;
  label: string;
}

export const pictureChoice = (w: Word): PictureChoice => ({
  id: w.id,
  emoji: w.emoji,
  label: w.text,
});

export const hasEmoji = (w: Word): boolean => w.emoji.trim().length > 0;

/**
 * The Italian pack, for `eligible`, which only gets the words (version 1 is Italian only).
 * Relations, letters and curriculum are the same in every Italian pack; notebook words are not,
 * so rounds always use the pack the runner passes in.
 */
export const italianPack: LessonPack = loadLanguage('it');

/** Shakes one choice for a moment after a wrong answer; never red. */
export function useShake(ms = 400): [string | undefined, (id: string) => void] {
  const [shaking, setShaking] = useState<string | undefined>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const shake = (id: string) => {
    clearTimeout(timer.current);
    setShaking(id);
    timer.current = setTimeout(() => setShaking(undefined), ms);
  };
  return [shaking, shake];
}

/** Shown in place of the item's picture when a round hides it (a check round at level ≥ 2). */
export const NO_PICTURE = '👂';

/** A choice without its picture: the written word only, so only reading finds it. */
export const withoutPicture = (c: PictureChoice): PictureChoice => ({ ...c, emoji: '' });

/** Pause between the syllables that stand in for a letter's sound ("ba … be … bi"). */
export const SYLLABLE_SOUND_GAP_MS = 300;

/**
 * Letters the voice can't say alone (content's `bySyllables`): the games say their syllables
 * instead. Lower case letter → its syllables.
 */
export function syllableLetters(pack: LessonPack): Map<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  for (const l of pack.letters)
    if (l.kind === 'sound' && l.bySyllables) out.set(l.letter.toLowerCase(), l.bySyllables);
  return out;
}

/** How fast the 🐢 reads a sentence (there is no slow recording; pitch is kept). */
export const SENTENCE_SLOW_RATE = 0.75;
