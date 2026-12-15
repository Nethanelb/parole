/**
 * Il suono della lettera (new; replaces the prototype's "La vocale giusta"): a letter's *sound*
 * plays (/m/, never the name "emme") and she picks the letter from 3. Items are the game's own
 * (`itemsFrom: 'custom'`), one per letter with a sound clip, each at the curriculum stage that
 * teaches it: core plays only letters she has reached, and previews the next stage's letters
 * after a meet round.
 *
 * Letters the voice can't say alone (B D G Z L R V: content's `bySyllables`) play their
 * syllables instead, "ba … be … bi", as Italian classes teach them.
 */
import type { LessonPack, Word } from '@parole/content';
import {
  byConfusion,
  type CustomItem,
  clip,
  confusableOf,
  type PackWord,
  pairKey,
  shuffle,
} from '@parole/core';
import { hasEmoji, italianPack, SYLLABLE_SOUND_GAP_MS } from '../shared';
import type { ClipRef, MeetCard, Round, RoundContext } from '../types';

export const CHOICES = 3;
/** Choices at level 3 (she knows the letter well). */
export const CHOICES_HARD = 4;

export interface SuonoLetteraItem extends CustomItem {
  /** Lower case. */
  letter: string;
  /** The stage that teaches the letter. */
  stage: string;
  ipa: string;
  /** Said through these syllables instead of alone (content's `bySyllables`). */
  bySyllables?: readonly string[];
}

export interface SuonoLetteraRound extends Round {
  letter: string;
  /** Lower case letters, the target among them. */
  choices: string[];
}

export const itemId = (letter: string): string => `sound:${letter}`;

/** The stage whose `letters` teach `letter`, if any. */
export function letterStage(letter: string, pack: LessonPack): string | undefined {
  return pack.curriculum.find((s) => s.letters.includes(letter))?.id;
}

/** One item per letter that has a sound clip and a stage, in curriculum order. */
export function itemsFor(pack: LessonPack): SuonoLetteraItem[] {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const out: SuonoLetteraItem[] = [];
  for (const l of pack.letters) {
    if (l.kind !== 'sound') continue;
    const stage = letterStage(l.letter, pack);
    if (!stage) continue;
    const item: SuonoLetteraItem = {
      id: itemId(l.letter),
      stage,
      source: 'base',
      letter: l.letter,
      ipa: l.ipa,
    };
    if (l.bySyllables) item.bySyllables = l.bySyllables;
    out.push(item);
  }
  const rank = (i: SuonoLetteraItem) => order.get(i.stage) ?? 0;
  return out.sort((a, b) => rank(a) - rank(b) || (a.letter < b.letter ? -1 : 1));
}

/** Ignores the words: this game plays its own letter items. */
export function eligible(
  _words: readonly PackWord[],
  pack: LessonPack = italianPack,
): SuonoLetteraItem[] {
  return itemsFor(pack);
}

/** What "the sound of the letter" plays: its sound clip, or its syllables one after the other. */
export function soundOf(item: SuonoLetteraItem): ClipRef {
  return item.bySyllables
    ? { ids: item.bySyllables.map((s) => clip.syllable(s)), gapMs: SYLLABLE_SOUND_GAP_MS }
    : clip.letter(item.letter, 'sound');
}

export function findItem(id: string, pack: LessonPack): SuonoLetteraItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/**
 * `n` letters (3): the target, its confusable partner when the curriculum teaches it no later
 * than the target (the one she mixes up most with it, from `pairs`; else at random), and letters
 * taught no later than the target (so ones she knows). Never two letters with the same sound.
 */
export function choicesFor(
  item: SuonoLetteraItem,
  pack: LessonPack,
  rng: RoundContext['rng'],
  n = CHOICES,
  pairs?: RoundContext['pairs'],
) {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const upTo = order.get(item.stage) ?? 0;
  const known = itemsFor(pack).filter(
    (i) => i.letter !== item.letter && i.ipa !== item.ipa && (order.get(i.stage) ?? 0) <= upTo,
  );
  const knownLetters = new Set(known.map((i) => i.letter));
  const [partner] = byConfusion(
    item.letter,
    shuffle(
      rng,
      confusableOf(item.letter, pack.language).filter((l) => knownLetters.has(l)),
    ),
    pairs ? { pairs } : undefined,
  );
  const others = shuffle(
    rng,
    known.filter((i) => i.letter !== partner).map((i) => i.letter),
  );
  const picked = [item.letter, ...(partner ? [partner] : []), ...others].slice(0, n);
  return { partner, choices: shuffle(rng, picked) };
}

/**
 * Level 3: 4 letters instead of 3 (when she knows enough letters). After a miss the hint plays
 * the sound, then a rotating example word ("come all'inizio di lupo").
 */
export function buildRound(
  item: SuonoLetteraItem,
  { pack, rng, level = 1, pairs }: RoundContext,
): SuonoLetteraRound {
  const sound = soundOf(item);
  const { partner, choices } = choicesFor(
    item,
    pack,
    rng,
    level >= 3 ? CHOICES_HARD : CHOICES,
    pairs,
  );
  const mouth = pack.language.letterHints[item.letter];
  // The hint's example word rotates (S18c): any picture word starting with the letter, so no
  // single picture becomes "the" answer. Picked last, so the choices don't depend on it.
  const [example] = shuffle(rng, exampleWords(item.letter, pack));
  const round: SuonoLetteraRound = {
    itemId: item.id,
    correctId: item.letter,
    clipIds: { prompt: sound, slow: sound },
    hintKey: mouth ? 'games.suono-lettera.hint' : 'hint.listenAgain',
    revealText: item.letter,
    letter: item.letter,
    choices,
  };
  if (mouth) {
    round.hintParams = { hint: mouth };
    round.revealNote = mouth;
  }
  if (example) {
    round.hintKey = mouth ? 'games.suono-lettera.hintWordMouth' : 'games.suono-lettera.hintWord';
    round.hintParams = { ...round.hintParams, word: example.text };
    round.hintClipIds = [sound, clip.word(example.id)];
  }
  if (partner) round.pair = pairKey(item.letter, partner);
  return round;
}

/**
 * Every example word for a letter: the picture words that start with it, easiest stage first
 * (ties by id).
 */
export function exampleWords(letter: string, pack: LessonPack): Word[] {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const rank = (w: Word) =>
    w.stage === null ? Number.POSITIVE_INFINITY : (order.get(w.stage) ?? 0);
  return pack.words
    .filter((w) => w.source === 'base' && hasEmoji(w) && w.text.toLowerCase().startsWith(letter))
    .sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1));
}

/**
 * Rule (S18c, against memorising one picture): the example word rotates. The `variant`-th meet
 * of a letter shows its `variant`-th example (L: lama, then lana, lupo…), wrapping round.
 */
export function exampleWord(letter: string, pack: LessonPack, variant = 0): Word | undefined {
  const all = exampleWords(letter, pack);
  return all.length > 0 ? all[Math.max(0, variant) % all.length] : undefined;
}

/**
 * The meet round for a new letter: the letter (tap: its sound) and an example word (rotating).
 * A letter said by syllables plays its first syllable, and shows them all as parts to tap.
 */
export function meetCard(
  item: SuonoLetteraItem,
  pack: LessonPack,
  label: (key: 'letter' | 'word', value: string) => string,
  variant = 0,
): MeetCard {
  const first = item.bySyllables?.[0];
  const sound = first ? clip.syllable(first) : clip.letter(item.letter, 'sound');
  const example = exampleWord(item.letter, pack, variant);
  const syllables = (item.bySyllables ?? []).map((s) => ({
    text: s,
    label: label('word', s),
    clipId: clip.syllable(s),
  }));
  const card: MeetCard = {
    titleKey: 'meet.letterTitle',
    text: item.letter,
    label: label('letter', item.letter),
    clips: example
      ? { normal: sound, slow: sound, after: clip.word(example.id) }
      : { normal: sound, slow: sound },
    parts: [
      ...syllables,
      ...(example
        ? [
            {
              text: example.text,
              label: label('word', example.text),
              clipId: clip.word(example.id),
            },
          ]
        : []),
    ],
  };
  if (example) card.emoji = example.emoji;
  return card;
}
