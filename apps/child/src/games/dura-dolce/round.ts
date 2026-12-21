/**
 * Dura o dolce? (S26): the hard/soft C and G rule. CA CO CU, GA GO GU and CHE CHI, GHE GHI are
 * hard (🪨 dura); CE CI, GE GI are soft (🍬 dolce). Items are the game's own, from picture words
 * whose first syllable shows the rule:
 * - `leggi-dura` / `leggi-dolce`: the word is written, its C/G and the next letter boxed; no
 *   picture and no word said first (that would give it away). She taps 🪨 or 🍬; then the word
 *   is said and its picture appears.
 * - `scrivi` (once CHE CHI is taught): the picture and the word said; she picks how it starts,
 *   CHI or CI, CHE or CE (GHI/GI, GHE/GE).
 * Core alternates the three kinds, so hard and soft take turns.
 *
 * Rules (agreed with the parents, 2026-12-21): shown only when the hard and soft C/G units are
 * taught (`minStage`); CIA/GIA words are left out (the silent i would confuse her); the hint is
 * the start boxed and said with the word ("ce … cena"), no sentence. Not a production game.
 */
import type { LessonPack, Word } from '@parole/content';
import { type CustomItem, clip, type PackWord, shuffle } from '@parole/core';
import { hasPicture, isWord, italianPack, pictureOf } from '../shared';
import type { ClipRef, Round, RoundContext } from '../types';

export type Hardness = 'dura' | 'dolce';
export const ANSWERS: readonly Hardness[] = ['dura', 'dolce'];
export type DuraDolceKind = 'leggi-dura' | 'leggi-dolce' | 'scrivi';
/** The unit that teaches CHE CHI, GHE GHI: `scrivi` items wait for it. */
export const CHE_CHI_UNIT = 'che-chi';
/** Pause between the dura and dolce clips (the buttons light up in turn). */
export const ANSWER_GAP_MS = 300;
/** Pause between a syllable and its word in the hint. */
export const HINT_GAP_MS = 400;

export interface CgStart {
  /** How the word starts, lower case: "ca", "ce", "chi"… */
  start: string;
  hardness: Hardness;
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const VOWELS = 'aeiou';

/** Rule: how a word's first syllable shows the C/G rule, or undefined if it doesn't. */
export function cgStart(text: string): CgStart | undefined {
  const t = plain(text);
  const [c, n, m] = [t[0] ?? '', t[1] ?? '', t[2] ?? ''];
  if (c !== 'c' && c !== 'g') return undefined;
  if (n === 'h')
    return 'ei'.includes(m) && m ? { start: t.slice(0, 3), hardness: 'dura' } : undefined;
  if ('aou'.includes(n) && n) return { start: t.slice(0, 2), hardness: 'dura' };
  if ('ei'.includes(n) && n) {
    // CIA CIO CIU, GIA GIO, CIE: the i is silent there (a later unit).
    if (n === 'i' && VOWELS.includes(m) && m) return undefined;
    return { start: t.slice(0, 2), hardness: 'dolce' };
  }
  return undefined;
}

/** The other spelling of a start before E or I: CE ↔ CHE, GI ↔ GHI (else undefined). */
export function otherSpelling(start: string): string | undefined {
  if (/^[cg]h[ei]$/.test(start)) return start[0] + start.slice(2);
  if (/^[cg][ei]$/.test(start)) return `${start[0]}h${start[1]}`;
  return undefined;
}

export interface DuraDolceItem extends CustomItem {
  kind: DuraDolceKind;
  wordId: string;
}

export interface DuraDolceRound extends Round {
  kind: DuraDolceKind;
  /** The word as written. */
  text: string;
  /** How it starts (lower case): boxed in `leggi` rounds, the answer in `scrivi` rounds. */
  start: string;
  emoji: string;
  /** `scrivi`: the two spellings, shuffled. */
  choices?: string[];
  /** `leggi`: 🪨 dura then 🍬 dolce, always in that place (like Vero o falso's buttons). */
  answers?: readonly Hardness[];
}

const kindOf = (s: CgStart): DuraDolceKind =>
  s.hardness === 'dura' ? 'leggi-dura' : 'leggi-dolce';

/** The stage that teaches CHE CHI in this pack (her class's steps), if any. */
function cheChiStage(pack: LessonPack) {
  return pack.curriculum.find((s) => s.units.includes(CHE_CHI_UNIT));
}

/** The later of two stages (by order); a null stage stays null. */
function later(pack: LessonPack, a: string | null, b: string | undefined): string | null {
  if (a === null || b === undefined) return a;
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  return (order.get(b) ?? 0) > (order.get(a) ?? 0) ? b : a;
}

/** Every item: each fitting picture word in `leggi`, and in `scrivi` before an E or I. */
export function itemsFor(pack: LessonPack, words: readonly Word[] = pack.words): DuraDolceItem[] {
  const cheChi = cheChiStage(pack)?.id;
  return words
    .filter((w) => w.source !== 'notebook' && hasPicture(w))
    .flatMap((w) => {
      const s = cgStart(w.text);
      if (!s) return [];
      const out: DuraDolceItem[] = [
        { id: `leggi:${w.id}`, stage: w.stage, source: 'base', kind: kindOf(s), wordId: w.id },
      ];
      if (otherSpelling(s.start) && cheChi)
        out.push({
          id: `scrivi:${w.id}`,
          stage: later(pack, w.stage, cheChi),
          source: 'base',
          kind: 'scrivi',
          wordId: w.id,
        });
      return out;
    });
}

/** Ignores the words she was given: this game makes its own items from the pack's words. */
export function eligible(
  _words: readonly PackWord[],
  pack: LessonPack = italianPack,
): DuraDolceItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): DuraDolceItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

export function buildRound(item: DuraDolceItem, { pack, rng }: RoundContext): DuraDolceRound {
  const word = pack.words.find((w) => w.id === item.wordId);
  const text = word && isWord(word) ? word.text : item.wordId;
  const s = cgStart(text) ?? { start: text.slice(0, 2), hardness: 'dura' as const };
  const emoji = word ? pictureOf(word) : '';
  const wordClip = clip.word(item.wordId);
  const saysStart: ClipRef = {
    ids: [clip.syllable(s.start), clip.word(item.wordId, 'slow')],
    gapMs: HINT_GAP_MS,
  };
  const base = {
    itemId: item.id,
    kind: item.kind,
    text,
    start: s.start,
    emoji,
    revealText: text,
    hintShow: { text: s.start },
    hintClipIds: [saysStart],
    winClipIds: [wordClip],
  };
  if (item.kind === 'scrivi') {
    const other = otherSpelling(s.start) ?? s.start;
    return {
      ...base,
      correctId: s.start,
      choices: shuffle(rng, [s.start, other]),
      clipIds: { prompt: wordClip, slow: clip.word(item.wordId, 'slow') },
      hintKey: 'games.dura-dolce.hintWrite',
      hintShow: { emoji, text: s.start },
      picture: true,
    };
  }
  // The question is the two answers said in turn, each button lighting up (she sees what she
  // hears); the word itself would give the answer away.
  const answers: ClipRef = {
    ids: [clip.ui('dura'), clip.ui('dolce')],
    gapMs: ANSWER_GAP_MS,
    follow: true,
  };
  return {
    ...base,
    correctId: s.hardness,
    answers: ANSWERS,
    clipIds: { prompt: answers, slow: answers },
    hintKey: 'games.dura-dolce.hintRead',
  };
}
