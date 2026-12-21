/**
 * Leggo e capisco (replaces S25's Vero o falso?, parents 2026-12-21: "I need her to learn to
 * read, write and understand", not to match a sentence with a picture). No picture at all: she
 * understands from the text alone. Three kinds of round, opened by the item's level:
 *
 * 1. `domanda` (level 1+): she reads the sentence; a question about it is spoken and shown
 *    ("Chi ama la mela?"); she taps the written answer (Papà · Il lupo · Il maiale).
 * 2. `senso` (level 2+): two sentences of the same words, one makes no sense ("La mela ama
 *    papà"); she taps the one that does. Only reading every word in order tells them apart.
 * 3. `scrivi` (level 3): she hears the sentence and builds it from its words (production).
 *
 * Items are the pack's sentences with questions (`itemsFrom: 'custom'`, the sentence's stage).
 * The sentence is never read out before she answers in `domanda` and `senso` (she reads it);
 * it plays after the win.
 */
import type { LessonPack, Sentence } from '@parole/content';
import { type CustomItem, clip, type PackWord, questionVariant, shuffle } from '@parole/core';
import { italianPack, SENTENCE_SLOW_RATE } from '../shared';
import type { Round, RoundContext } from '../types';

export type LeggoKind = 'domanda' | 'senso' | 'scrivi';

/** The level from which each kind plays. */
export const KIND_LEVEL: Record<LeggoKind, number> = { domanda: 1, senso: 2, scrivi: 3 };

export interface LeggoItem extends CustomItem {
  sentence: Sentence;
}

export interface LeggoChoice {
  /** What she answers: the text itself, so her `wrongChoice` reads as what she picked. */
  id: string;
  text: string;
  /** `senso`: the sentence's words, every other one in another colour. */
  words?: string[];
}

export interface LeggoTile {
  /** The word's position in the sentence: the same word twice stays two tiles. */
  id: string;
  text: string;
}

export interface LeggoRound extends Round {
  kind: LeggoKind;
  /** `domanda`: the sentence she reads, word by word. */
  words: string[];
  /** `domanda`: the question, shown under the sentence (it is also spoken). */
  question?: string;
  /** `domanda`: where the answer sits in `words` (first and last index), boxed after the win. */
  answerAt?: [number, number];
  /** `domanda`: 3 answers; `senso`: the 2 sentences. Shuffled. */
  choices: LeggoChoice[];
  /** `scrivi`: the sentence's words, shuffled, in lower case (names keep their capital). */
  tiles: LeggoTile[];
}

/** Item ids: `lc:<sentence id>` (a sentence id alone is Leggi e trova's item). */
export const itemId = (s: Pick<Sentence, 'id'>): string => `lc:${s.id}`;

export const sentenceWords = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/** Lower case, letters only, single spaces: how answers are compared ("L’aquila" = "l aquila"). */
export const plain = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\p{L}]+/gu, ' ')
    .trim();

/** Sentences with at least one question. */
export function itemsFor(pack: LessonPack): LeggoItem[] {
  return pack.sentences
    .filter((s) => (s.questions?.length ?? 0) > 0)
    .map((sentence) => ({ id: itemId(sentence), stage: sentence.stage, source: 'base', sentence }));
}

/** Ignores the words: this game plays the pack's sentences. */
export function eligible(_words: readonly PackWord[], pack: LessonPack = italianPack): LeggoItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): LeggoItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/** The kinds this sentence can play at this level (`domanda` always, as a fallback). */
export function kindsFor(s: Sentence, level: number): LeggoKind[] {
  const out: LeggoKind[] = ['domanda'];
  if (level >= KIND_LEVEL.senso && s.nonsense) out.push('senso');
  if (level >= KIND_LEVEL.scrivi && sentenceWords(s.text).length >= 2) out.push('scrivi');
  return out;
}

/**
 * First and last word index of `part` in `words`, compared as `plain` text ("L’aquila" is one
 * written word for two plain ones, "l aquila").
 */
export function findPart(words: readonly string[], part: string): [number, number] | undefined {
  const tokens = words.flatMap((w, i) =>
    plain(w)
      .split(' ')
      .map((t) => ({ t, i })),
  );
  const want = plain(part).split(' ');
  for (let k = 0; k + want.length <= tokens.length; k++) {
    if (want.every((w, j) => tokens[k + j]?.t === w)) {
      const first = tokens[k]?.i ?? 0;
      return [first, tokens[k + want.length - 1]?.i ?? first];
    }
  }
  return undefined;
}

/** A tile's text: lower case, except a name ("Nina"), so the first word isn't given away. */
export function tileText(word: string, index: number): string {
  const name = index > 0 && /^\p{Lu}/u.test(word);
  return name ? word : word.toLowerCase();
}

/** What a built sentence answers: her words in order, compared as `plain` text. */
export const builtAnswer = (texts: readonly string[]): string => texts.map(plain).join(' ');

function shuffleOutOfOrder(tiles: LeggoTile[], rng: RoundContext['rng']): LeggoTile[] {
  const answer = builtAnswer(tiles.map((t) => t.text));
  const inOrder = (ts: readonly LeggoTile[]) => builtAnswer(ts.map((t) => t.text)) === answer;
  let out = shuffle(rng, tiles);
  for (let i = 0; i < 5 && inOrder(out); i++) out = shuffle(rng, tiles);
  if (inOrder(out)) out = [...tiles.slice(1), ...tiles.slice(0, 1)];
  return out;
}

export function buildRound(item: LeggoItem, ctx: RoundContext): LeggoRound {
  const { rng } = ctx;
  const s = item.sentence;
  const words = sentenceWords(s.text);
  const spoken = clip.sentence(s.id);
  const kinds = kindsFor(s, ctx.level ?? 1);
  const kind = kinds[Math.floor(rng.next() * kinds.length)] ?? 'domanda';
  const base = {
    itemId: item.id,
    kind,
    words,
    revealText: s.text,
    // The sentence stays on screen (or is built): no second copy after the win.
    hideReveal: true,
    // After the win she hears the sentence she read or built.
    winClipIds: [spoken],
    slowRate: SENTENCE_SLOW_RATE,
    choices: [] as LeggoChoice[],
    tiles: [] as LeggoTile[],
  };

  if (kind === 'senso' && s.nonsense) {
    const choices = shuffle(rng, [s.text, s.nonsense]).map((text) => ({
      id: text,
      text,
      words: sentenceWords(text),
    }));
    const asked = clip.ui('quale-frase');
    return {
      ...base,
      correctId: s.text,
      clipIds: { prompt: asked, slow: asked },
      // The question is spoken; the sentences are hers to read (reading them out would answer).
      hintKey: 'games.leggo-capisco.hint-senso',
      hintClipIds: [clip.ui('riprova')],
      choices,
    };
  }

  if (kind === 'scrivi') {
    const tiles = words.map((w, i) => ({ id: String(i), text: tileText(w, i) }));
    return {
      ...base,
      correctId: builtAnswer(words),
      // She writes what she hears: the sentence plays at once, and again after a miss.
      clipIds: { prompt: spoken, slow: spoken },
      hintKey: 'games.leggo-capisco.hint-scrivi',
      hintClipIds: [clip.ui('riprova'), spoken],
      // The sentence she built is what she hears again: no second clip after the win.
      winClipIds: [],
      tiles: shuffleOutOfOrder(tiles, rng),
      production: true,
    };
  }

  const questions = s.questions ?? [];
  const qi = Math.floor(rng.next() * questions.length);
  const q = questions[qi] ?? questions[0];
  if (!q) throw new Error(`${s.id} has no question`);
  const asked = clip.sentence(s.id, questionVariant(questions.indexOf(q)));
  const round: LeggoRound = {
    ...base,
    correctId: q.answer,
    question: q.q,
    // The question is spoken at once (it doesn't give the answer); the sentence she reads.
    clipIds: { prompt: asked, slow: asked },
    hintKey: 'games.leggo-capisco.hint-domanda',
    hintClipIds: [clip.ui('riprova'), asked],
    choices: shuffle(rng, [q.answer, ...q.wrong]).map((text) => ({ id: text, text })),
  };
  const at = findPart(words, q.answer);
  if (at) round.answerAt = at;
  return round;
}
