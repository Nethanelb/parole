/**
 * The contract every game implements. Games are pure UI plus a pure round builder: they never
 * touch storage or audio files. The session runner gives them a round, plays clips for them
 * through `playClip`, and records what `onAnswer` reports.
 */
import type { LessonPack, Word } from '@parole/content';
import type { GameDef, Level, PackWord, Progress, Rng, SkillId, TrackId } from '@parole/core';
import type { ComponentType } from 'preact';
import type { MessageKey } from '../i18n';

/** Same values as the audio player's `PlayResult`; games must not import the player. */
export type ClipResult = 'played' | 'missing' | 'stopped' | 'blocked';
/** `slow`: the 🐢 button or a hint, which keep letter sounds at learning speed. */
export interface PlayOptions {
  slow?: boolean;
  /** Playback speed, pitch kept (1 = as recorded): for clips with no slow recording. */
  rate?: number;
}
export type PlayClip = (clipId: string, opts?: PlayOptions) => Promise<ClipResult>;
/** Plays clips one after another with `gapMs` between them (the player's `playSequence`). */
export type PlaySequence = (
  clipIds: readonly string[],
  gapMs: number,
  opts?: PlayOptions,
) => Promise<ClipResult[]>;

/** Clips said one after another with a pause between them (e.g. a word sound by sound). */
export interface ClipSequence {
  ids: readonly string[];
  gapMs: number;
  /**
   * Played clip by clip, telling the view which one is playing (`GameViewProps.saying`), so a
   * picture lights up while its word is said (S22f, Fai rima: she sees what she hears).
   */
  follow?: boolean;
}
/** One clip id, or a sequence of clips. */
export type ClipRef = string | ClipSequence;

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
  clipIds: { prompt: ClipRef; slow: ClipRef };
  /**
   * After a wrong answer, for screen readers and parents only: she sees 👂 and `hintShow`,
   * never a sentence to read (S19b: a dyslexic child can't read a hint mid-game).
   */
  hintKey: MessageKey;
  /** Fills the `{name}` placeholders of `hintKey`. */
  hintParams?: Record<string, string>;
  /** What the hint shows next to the 👂: a picture and/or a word or syllables, no sentence. */
  hintShow?: { emoji?: string; text?: string };
  /** Played one after the other after every wrong answer, in place of `clipIds.slow`. */
  hintClipIds?: readonly ClipRef[];
  /** Played one after the other after a correct answer, in place of `clipIds.prompt`. */
  winClipIds?: readonly ClipRef[];
  /**
   * Speed of `clipIds.slow` when there is no slow recording of it (sentences): the 🐢 and the
   * hints then play it slowed down, pitch kept (S19b: 🐢 did nothing in Leggi e trova).
   */
  slowRate?: number;
  /** Default true. False: the prompt plays only from "Ascolta" (e.g. it would say the answer). */
  autoPlay?: boolean;
  /** Revealed with `<ColoredWord>` after a correct answer, and shown when a clip is missing. */
  revealText: string;
  /**
   * S22g: show only the ⭐ after a win, no written word (Batti le sillabe: pictures only, its
   * view shows the claps). `revealText` stays for screen readers.
   */
  hideReveal?: boolean;
  /** A plain line shown under the revealed text (e.g. how the letter is shaped). */
  revealNote?: string;
  /** The letter pair the round tests, e.g. "M/N" (core's `pairKey`). */
  pair?: string;
  /** The round shows the item's picture (recorded as `pictureShown`: a picture can be remembered). */
  picture?: boolean;
  /**
   * S25: she produces the answer in this round (recorded as `production`), for games that only
   * sometimes ask for it (Scatole dei suoni from level 2).
   */
  production?: boolean;
}

export interface RoundContext {
  pack: LessonPack;
  rng: Rng;
  /**
   * The item's level from her results (core's `itemLevel`, default 1): games make the round
   * harder at a higher level (more choices, closer distractors). Lower case at level 3 is the
   * runner's job.
   */
  level?: Level;
  /**
   * Hide the item's picture (a check round at level ≥ 2, core's `hidePicture`): show the word
   * written instead, so only reading gets it right.
   */
  noPicture?: boolean;
  /** Her letter mix-ups (`progress.pairs`): letter games pick the most confused look-alike. */
  pairs?: Progress['pairs'];
  /**
   * A contrast round (S23, core's `PlannedRound.contrast`) of this voicing pair ("B/P"): only
   * for games with `playsContrast`.
   */
  contrast?: string;
  /** The parents' letter case (S18): Scrivi col dito traces lower-case b d p q with `lower`. */
  letterCase?: 'upper' | 'lower';
}

export type AnswerOutcome = 'correct' | 'retry';

export interface GameViewProps<R extends Round> {
  round: R;
  /** Report a choice; the runner answers whether it was right. Ignored once the round is won. */
  onAnswer: (choiceId: string) => AnswerOutcome;
  playClip: PlayClip;
  /** The clip of a `follow` sequence playing now (its index), else undefined. */
  saying?: number;
  /**
   * Ends the round unscored (S26): the keyboard / screen-reader alternative of a game that can't
   * be played by tapping (Scrivi col dito's "Fatto"). Not given in the demo.
   */
  onSkip?: () => void;
}

/**
 * What a meet round shows ("Incontra"): nothing to get wrong. Tapping `text` alternates the
 * `normal` and `slow` clips; each part (a syllable, an example word) plays its own clip.
 */
export interface MeetCard {
  titleKey: MessageKey;
  text: string;
  /** Accessible name of the `text` button. */
  label: string;
  emoji?: string;
  /**
   * `after` plays right after `normal` (on show and on a tap of the text): a new letter's sound
   * then its example word, "L … lama", so she links the two.
   */
  clips: {
    normal: string;
    slow: string;
    after?: string;
    /** Played instead of `normal`/`slow` (on show and on a tap): a letter's syllables in turn. */
    sequence?: readonly string[];
  };
  /**
   * Tappable rows: a syllable, an example word… With `word` and `thenClipId` the row shows a
   * syllable with its word and picture ("PA 👨 papà") and says one then the other (S19b).
   */
  parts: readonly {
    text: string;
    label: string;
    clipId: string;
    emoji?: string;
    word?: string;
    thenClipId?: string;
  }[];
}

/**
 * A game's item type `I` is a pack `Word`, except for `itemsFrom: 'custom'` games, which make
 * their own items and must provide `findItem`.
 */
export interface ChildGame<R extends Round = Round, I = Word> extends GameDef {
  track: TrackId;
  skill: SkillId;
  /**
   * Default curriculum stage where the game first has what she needs (core's `stageOpen`, S20):
   * a reading game is ready once her own step reaches it (S22g); a listening game (`byEar`)
   * is always ready and takes its first words from here.
   */
  minStage: string;
  /**
   * A listening game (S22g): she never has to read, so it doesn't wait for her letters; it
   * plays the class's words (or the first ones) whatever her own step.
   */
  byEar?: boolean;
  /** Plays contrast rounds of flagged voicing pairs (S23: Quale parola). */
  playsContrast?: boolean;
  /** Items this game plays; `pack` is the pack being played (her class's steps). */
  eligible(items: readonly PackWord[], pack: LessonPack): PackWord[];
  titleKey: MessageKey;
  subtitleKey: MessageKey;
  /** An emoji. */
  icon: string;
  /** Pure: the same item, pack and rng state always give the same round. */
  buildRound(item: I, ctx: RoundContext): R;
  /** `custom` games only: the item with this id (word games' items are the pack's words). */
  findItem?(id: string, pack: LessonPack): I | undefined;
  /**
   * `custom` games that allow preview: the meet round for one of their items (word games use
   * the word's own card). `variant` = how many times she has met it: rotate examples with it.
   */
  meetCard?(item: I, pack: LessonPack, variant?: number): MeetCard;
  /**
   * How to play (S22f): what the demo's hand taps in `View`, in order (CSS selectors, see
   * `demo/taps.ts`) to play `round` right. Every game has this or its own `HowTo`.
   */
  demoTaps?(round: R): readonly string[];
  /** A demo of its own, shown in place of the hand demo (Batti le sillabe), nothing to read. */
  HowTo?: ComponentType<HowToProps>;
  /**
   * Its `HowTo` is a lesson (Dura o dolce?, parents 2026-12-21): when it isn't due, the session
   * opens with a choice, 📖 the lesson again or ▶️ play.
   */
  lesson?: boolean;
  View: ComponentType<GameViewProps<R>>;
}

export interface HowToProps {
  pack: LessonPack;
  playClip: PlayClip;
  /** She has seen how it works: the first round starts. */
  onDone: () => void;
  /** Units reached at the game's step (undefined: all, as in test mode). */
  taught?: ReadonlySet<string>;
}

/** A game of any round type, as the registry and runner hold them. */
// biome-ignore lint/suspicious/noExplicitAny: the registry mixes round types; each game is typed where it is defined.
export type AnyGame = ChildGame<any, any>;
