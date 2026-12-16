/**
 * Il treno delle sillabe (new): consonant + vowel syllables, the heart of the Italian method
 * (ma me mi mo mu). Items are the game's own (`itemsFrom: 'custom'`): every open syllable twice,
 * once per kind, and core alternates the kinds:
 * - `build`: a syllable plays; she hooks the right vowel carriage onto the consonant engine;
 * - `read`: a syllable is written; she picks the matching sound from 2 or 3 audio buttons.
 * Each syllable sits at the stage that teaches it (`ca` at hard C, `ce` at soft C), so core plays
 * only syllables she has reached and previews the next stage's consonant after a meet round.
 */
import { computeStage, type LessonPack } from '@parole/content';
import {
  type CustomItem,
  clip,
  confusableOf,
  type OpenSyllable,
  openSyllables,
  type PackWord,
  pairKey,
  plainVowels,
  shuffle,
} from '@parole/core';
import { italianPack } from '../shared';
import type { MeetCard, Round, RoundContext } from '../types';

export type TrenoKind = 'build' | 'read';
export const KINDS: readonly TrenoKind[] = ['build', 'read'];
/** Pause between the sounds of a read round when "Ascolta" plays them all. */
export const GAP_MS = 700;
export const SLOW_GAP_MS = 1400;

export interface TrenoItem extends CustomItem, OpenSyllable {
  kind: TrenoKind;
  /** The stage that teaches the syllable. */
  stage: string;
}

/** A carriage (build) or a sound button (read); `id` is the syllable it makes. */
export interface TrenoChoice {
  id: string;
  /** Build: the vowel on the carriage. Read: the sound's clip. */
  vowel: string;
  clipId: string;
}

export interface TrenoRound extends Round {
  kind: TrenoKind;
  consonant: string;
  syllable: string;
  /** Build: the carriages in vowel order. Read: the sounds, shuffled, numbered from 1. */
  choices: TrenoChoice[];
}

export const itemId = (kind: TrenoKind, syllable: string): string => `${kind}:${syllable}`;

/** The other kind's item of the same syllable: both teach "pa", so one meet card is enough. */
export function sameAs(id: string): string[] {
  const [kind, syllable] = id.split(':');
  return syllable ? KINDS.filter((k) => k !== kind).map((k) => itemId(k, syllable)) : [];
}

/** Every open syllable the curriculum teaches, with its stage, in curriculum order. */
export function syllablesFor(pack: LessonPack): (OpenSyllable & { stage: string })[] {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const out: (OpenSyllable & { stage: string })[] = [];
  for (const s of openSyllables(pack.letters, pack.language)) {
    const stage = computeStage({ text: s.text }, pack.curriculum, pack.language.code);
    if (stage) out.push({ ...s, stage });
  }
  const rank = (s: { stage: string }) => order.get(s.stage) ?? 0;
  // A stable sort keeps the letter order within a stage.
  return out.sort((a, b) => rank(a) - rank(b));
}

export function itemsFor(pack: LessonPack): TrenoItem[] {
  return syllablesFor(pack).flatMap((s) =>
    KINDS.map((kind) => ({ ...s, id: itemId(kind, s.text), source: 'base' as const, kind })),
  );
}

/** Ignores the words: this game plays its own syllable items. */
export function eligible(_words: readonly PackWord[], pack: LessonPack = italianPack): TrenoItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): TrenoItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/** Syllables taught no later than `stage` (she knows them when the item is hers). */
function knownBy(stage: string, pack: LessonPack) {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const upTo = order.get(stage) ?? 0;
  return syllablesFor(pack).filter((s) => (order.get(s.stage) ?? 0) <= upTo);
}

const choice = (s: OpenSyllable): TrenoChoice => ({
  id: s.text,
  vowel: s.vowel,
  clipId: clip.syllable(s.text),
});

/** Build: one carriage per vowel whose syllable with this consonant is taught by then. */
export function carriages(item: TrenoItem, pack: LessonPack): TrenoChoice[] {
  const vowels = plainVowels(pack.language);
  return knownBy(item.stage, pack)
    .filter((s) => s.consonant === item.consonant)
    .sort((a, b) => vowels.indexOf(a.vowel) - vowels.indexOf(b.vowel))
    .map(choice);
}

/**
 * Read: the syllable, one with the same vowel and another consonant (the confusable partner when
 * taught, e.g. "na" for "ma") and one with the same consonant and another vowel.
 */
export function sounds(item: TrenoItem, pack: LessonPack, rng: RoundContext['rng']) {
  const known = knownBy(item.stage, pack).filter((s) => s.text !== item.text);
  const sameVowel = known.filter((s) => s.vowel === item.vowel);
  const partners = new Set(confusableOf(item.consonant, pack.language));
  const [partner] = shuffle(
    rng,
    sameVowel.filter((s) => partners.has(s.consonant)),
  );
  const [otherConsonant] = partner ? [partner] : shuffle(rng, sameVowel);
  const [otherVowel] = shuffle(
    rng,
    known.filter((s) => s.consonant === item.consonant),
  );
  const picked: OpenSyllable[] = [];
  for (const s of [item, otherConsonant, otherVowel]) if (s) picked.push(s);
  return { partner: partner?.consonant, choices: shuffle(rng, picked).map(choice) };
}

export function buildRound(item: TrenoItem, { pack, rng }: RoundContext): TrenoRound {
  const said = clip.syllable(item.text);
  const base = {
    itemId: item.id,
    correctId: item.text,
    kind: item.kind,
    consonant: item.consonant,
    syllable: item.text,
    revealText: item.text,
    winClipIds: [said],
  };
  if (item.kind === 'build') {
    return {
      ...base,
      // There is no slow syllable clip: both buttons say it.
      clipIds: { prompt: said, slow: said },
      hintKey: 'games.treno-sillabe.buildHint',
      // Shuffled (S18c): in vowel order "ma" would always be first, a place to remember, not
      // a syllable to read. The meet card keeps the vowel order.
      choices: shuffle(rng, carriages(item, pack)),
    };
  }
  const { partner, choices } = sounds(item, pack, rng);
  const ids = choices.map((c) => c.clipId);
  const round: TrenoRound = {
    ...base,
    // "Ascolta" plays the numbered sounds in order; saying the syllable would give it away.
    clipIds: { prompt: { ids, gapMs: GAP_MS }, slow: { ids, gapMs: SLOW_GAP_MS } },
    autoPlay: false,
    hintKey: 'games.treno-sillabe.readHint',
    hintClipIds: [clip.ui('riprova')],
    choices,
  };
  if (partner) round.pair = pairKey(item.consonant, partner);
  return round;
}

/** The meet round for a new syllable: it (tap: its sound) and its family (sa se si so su). */
export function meetCard(
  item: TrenoItem,
  pack: LessonPack,
  label: (syllable: string) => string,
): MeetCard {
  const said = clip.syllable(item.text);
  return {
    titleKey: 'meet.syllableTitle',
    text: item.text,
    label: label(item.text),
    emoji: '🚂',
    clips: { normal: said, slow: said },
    parts: carriages(item, pack).map((c) => ({ text: c.id, label: label(c.id), clipId: c.clipId })),
  };
}
