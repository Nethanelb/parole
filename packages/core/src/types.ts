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
  /** The demo game's skill (dev and test builds only). */
  | 'demo';

/**
 * Why the session builder put the item in the session. `check`: a round of a step's check
 * ("Sfida"), which unlocks the next step when she passes it.
 */
export type AttemptRole = 'surewin' | 'current' | 'review' | 'preview' | 'meet' | 'check';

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
  responseMs: number;
  packVersion: number;
}
