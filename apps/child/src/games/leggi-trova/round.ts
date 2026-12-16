/**
 * Leggi e trova (port of the prototype's `read`): read a sentence, find its picture.
 * Items are the pack's sentences (`itemsFrom: 'custom'`); each keeps its curriculum stage, and
 * core's `buildSession` only plays sentences at or before her stage (every word is readable).
 */
import type { LessonPack, Sentence } from '@parole/content';
import { type CustomItem, clip, type PackWord, shuffle } from '@parole/core';
import { italianPack, SENTENCE_SLOW_RATE } from '../shared';
import type { Round, RoundContext } from '../types';

/** How many wrong pictures a round offers. */
export const DISTRACTORS = 2;

export interface SentenceItem extends CustomItem {
  sentence: Sentence;
}

/** A picture to tap; `id` is the sentence it belongs to. */
export interface PictureOption {
  id: string;
  emoji: string;
  /** Accessible name: the word the picture shows (e.g. "mela"), else the emoji. */
  label: string;
}

export interface LeggiTrovaRound extends Round {
  /** The sentence's words, shown in alternating colours. */
  words: string[];
  choices: PictureOption[];
}

const toItem = (sentence: Sentence): SentenceItem => ({
  id: sentence.id,
  stage: sentence.stage,
  source: 'base',
  sentence,
});

/** Sentences with a picture. */
export function itemsFor(pack: LessonPack): SentenceItem[] {
  return pack.sentences.filter((s) => s.emoji.trim().length > 0).map(toItem);
}

/** Ignores the words: this game plays the pack's sentences. */
export function eligible(
  _words: readonly PackWord[],
  pack: LessonPack = italianPack,
): SentenceItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): SentenceItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/** The word the picture shows: a word of the sentence with the same emoji, else its last word. */
export function pictureLabel(s: Sentence, pack: LessonPack): string {
  const words = s.wordIds.map((id) => pack.words.find((w) => w.id === id)).filter((w) => !!w);
  return (words.find((w) => w.emoji === s.emoji) ?? words.at(-1))?.text ?? s.emoji;
}

const option = (s: Sentence, pack: LessonPack): PictureOption => ({
  id: s.id,
  emoji: s.emoji,
  label: pictureLabel(s, pack),
});

export function buildRound(item: SentenceItem, { pack, rng }: RoundContext): LeggiTrovaRound {
  const s = item.sentence;
  const emojis = new Set([s.emoji]);
  const others: Sentence[] = [];
  for (const o of shuffle(
    rng,
    itemsFor(pack).map((i) => i.sentence),
  )) {
    if (others.length >= DISTRACTORS) break;
    if (emojis.has(o.emoji)) continue;
    emojis.add(o.emoji);
    others.push(o);
  }
  const spoken = clip.sentence(s.id);
  return {
    itemId: s.id,
    correctId: s.id,
    // There is no slow sentence clip: the 🐢 plays the sentence slowed down.
    clipIds: { prompt: spoken, slow: spoken },
    slowRate: SENTENCE_SLOW_RATE,
    // She reads first: the sentence plays only from 🔊.
    autoPlay: false,
    hintKey: 'games.leggi-trova.hint',
    // Reading it out after a first miss would give the answer away: only "riprova".
    hintClipIds: [clip.ui('riprova')],
    revealText: s.text,
    words: s.text.split(/\s+/).filter(Boolean),
    choices: shuffle(rng, [s, ...others]).map((o) => option(o, pack)),
    // The pictures are the meaning she reads for: kept even in a check (S18c).
    picture: true,
  };
}
