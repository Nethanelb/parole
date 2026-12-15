/**
 * The contract every game implements. Games are pure UI plus a pure round builder: they never
 * touch storage or audio files. The session runner gives them a round, plays clips for them
 * through `playClip`, and records what `onAnswer` reports.
 */
import type { LessonPack, Word } from '@parole/content';
import type { GameDef, Rng, SkillId, TrackId } from '@parole/core';
import type { ComponentType } from 'preact';
import type { MessageKey } from '../i18n';

/** Same values as the audio player's `PlayResult`; games must not import the player. */
export type ClipResult = 'played' | 'missing' | 'stopped' | 'blocked';
export type PlayClip = (clipId: string) => Promise<ClipResult>;

/** What every round carries, so the runner can handle it the same way for every game. */
export interface Round {
  /** The item the attempt is recorded against (usually a word id). */
  itemId: string;
  /** The choice id that counts as correct. */
  correctId: string;
  /**
   * `prompt` plays when the round starts, from "Ascolta" and after a correct answer;
   * `slow` plays from "Piano" and after a wrong answer.
   */
  clipIds: { prompt: string; slow: string };
  /** Shown after a wrong answer, before the retry. */
  hintKey: MessageKey;
  /** Fills the `{name}` placeholders of `hintKey`. */
  hintParams?: Record<string, string>;
  /** Played one after the other after a first wrong answer, in place of `clipIds.slow`. */
  hintClipIds?: readonly string[];
  /** Played one after the other after a correct answer, in place of `clipIds.prompt`. */
  winClipIds?: readonly string[];
  /** Default true. False: the prompt plays only from "Ascolta" (e.g. it would say the answer). */
  autoPlay?: boolean;
  /** Revealed with `<ColoredWord>` after a correct answer, and shown when a clip is missing. */
  revealText: string;
  /** A plain line shown under the revealed text (e.g. how the letter is shaped). */
  revealNote?: string;
  /** The letter pair the round tests, e.g. "M/N" (core's `pairKey`). */
  pair?: string;
}

export interface RoundContext {
  pack: LessonPack;
  rng: Rng;
}

export type AnswerOutcome = 'correct' | 'retry';

export interface GameViewProps<R extends Round> {
  round: R;
  /** Report a choice; the runner answers whether it was right. Ignored once the round is won. */
  onAnswer: (choiceId: string) => AnswerOutcome;
  playClip: PlayClip;
}

/**
 * A game's item type `I` is a pack `Word`, except for `itemsFrom: 'custom'` games, which make
 * their own items and must provide `findItem`.
 */
export interface ChildGame<R extends Round = Round, I = Word> extends GameDef {
  track: TrackId;
  skill: SkillId;
  /** Curriculum stage id from which the game appears on the home screen. */
  minStage: string;
  titleKey: MessageKey;
  subtitleKey: MessageKey;
  /** An emoji. */
  icon: string;
  /** Pure: the same item, pack and rng state always give the same round. */
  buildRound(item: I, ctx: RoundContext): R;
  /** `custom` games only: the item with this id (word games' items are the pack's words). */
  findItem?(id: string, pack: LessonPack): I | undefined;
  View: ComponentType<GameViewProps<R>>;
}

/** A game of any round type, as the registry and runner hold them. */
// biome-ignore lint/suspicious/noExplicitAny: the registry mixes round types; each game is typed where it is defined.
export type AnyGame = ChildGame<any, any>;
