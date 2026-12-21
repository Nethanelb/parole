/** Domain types shared by the session builder, progress and the apps. */

/** The 5 learning tracks the home screen is organised by. */
export type TrackId = 'ascolto' | 'lettere' | 'sillabe' | 'parole' | 'frasi';

/** Every game, plus the "meet the word" round. */
export type GameId =
  | 'meet'
  | 'quale-parola'
  | 'che-lettera'
  | 'costruisci-parola'
  | 'fai-rima'
  | 'batti-sillabe'
  | 'bdpq'
  | 'dettato'
  | 'una-o-due'
  | 'leggi-trova'
  | 'suono-lettera'
  | 'robot-parla'
  | 'treno-sillabe'
  | 'separa-parole'
  /** S22g: she hears a word and taps its first vowel. */
  | 'prima-vocale'
  /** S25: Elkonin boxes, a letter for each sound she hears. */
  | 'scatole-suoni'
  /** A sentence to read and understand: questions, sense, writing it (was S25's Vero o falso?). */
  | 'leggo-capisco'
  /** S26: tracing a letter with a finger. */
  | 'scrivi-dito'
  /** S26: hard or soft C and G (CA CO CU CHE CHI vs CE CI). */
  | 'dura-dolce'
  /** S22g: her Verifica (a dictation with a parent), not a game on her home screen. */
  | 'verifica'
  /** The framework's demo game (dev and test builds only). */
  | 'demo';

/** What an attempt practises; mastery is tracked per skill. */
export type SkillId =
  | 'meet'
  | 'minimal-pairs'
  | 'letter-confusion'
  | 'syllable-building'
  | 'rhyme'
  | 'syllable-count'
  | 'mirror-letters'
  | 'dictation'
  | 'double-letters'
  | 'reading'
  | 'letter-sound'
  | 'blending'
  | 'syllable-reading'
  | 'word-boundaries'
  /** S22g: the first sound of a word (La prima vocale). */
  | 'first-sound'
  /** S25: a word split into its sounds, letter by letter (Scatole dei suoni). */
  | 'segmenting'
  /** Reading a sentence for its meaning (Leggo e capisco). */
  | 'sentence-reading'
  /** S26: writing a letter's strokes (Scrivi col dito). */
  | 'letter-writing'
  /** S26: the hard/soft C and G spelling rule (Dura o dolce?). */
  | 'c-g-rule'
  /** The demo game's skill (dev and test builds only). */
  | 'demo';

/**
 * Why the session builder put the item in the session. `check`: a round of a game's check
 * ("Sfida"), which makes that game harder when she passes it (S22g).
 */
export type AttemptRole =
  | 'surewin'
  | 'current'
  | 'review'
  | 'preview'
  | 'meet'
  | 'check'
  /** S22g: a learned item in her Verifica (its next-step items are `preview`). */
  | 'verifica';

/**
 * One answer to one item: a row of the attempts log, the source of truth for progress.
 * Whether it has been synced is a storage concern and stays out of core.
 */
export interface Attempt {
  /** uuid */
  id: string;
  deviceId: string;
  childId: string;
  /** Epoch milliseconds. */
  ts: number;
  gameId: GameId;
  skill: SkillId;
  /** Usually a word id. */
  itemId: string;
  role: AttemptRole;
  correctFirstTry: boolean;
  /** What she picked on a wrong first try. */
  wrongChoice?: string;
  /** The letter pair the item tests, e.g. "M/N" (see `pairKey`). */
  pair?: string;
  /** Time to the first answer. A quiet signal only: never shown to her, never a timer. */
  responseMs: number;
  /** Taps until right (1 = first try); fewer if she left the round before getting it. */
  tries?: number;
  /**
   * She left before finishing the round (S22e): saved so the miss counts, but no star.
   * Absent on older attempts (they count as finished).
   */
  left?: boolean;
  /** The round showed the item's picture (a picture can be remembered rather than read). */
  pictureShown?: boolean;
  /**
   * S25: the round asked her to produce the answer where the game only sometimes does
   * (Scatole dei suoni from level 2: she picks each letter among look-alikes).
   */
  production?: boolean;
  packVersion: number;
}
