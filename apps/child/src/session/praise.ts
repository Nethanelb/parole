/**
 * Praise for effort at the end of a session (S24, research: process praise, not speed or
 * score). One line, said and written the same (she sees what she hears), about what she *did*:
 * - she got a round right after a miss: she tried again ("Hai riprovato senza arrenderti.");
 * - otherwise what the game asked of her: listening, looking at letters, reading, spelling or
 *   building.
 * No line after a rest (she was guessing: "you listened to every sound" wouldn't be true), and
 * none for an empty session.
 */
import type { GameId, UiClipKey } from '@parole/core';

export type PraiseKey = Extract<UiClipKey, `lode-${string}`>;

/** What each game asks of her, as praise. Games not listed (the demo) get `lode-ascoltato`. */
export const GAME_PRAISE: Partial<Record<GameId, PraiseKey>> = {
  'quale-parola': 'lode-ascoltato',
  'fai-rima': 'lode-ascoltato',
  'batti-sillabe': 'lode-ascoltato',
  'robot-parla': 'lode-ascoltato',
  'suono-lettera': 'lode-ascoltato',
  'prima-vocale': 'lode-ascoltato',
  'che-lettera': 'lode-guardato',
  bdpq: 'lode-guardato',
  'una-o-due': 'lode-guardato',
  'treno-sillabe': 'lode-letto',
  'leggi-trova': 'lode-letto',
  'separa-parole': 'lode-letto',
  dettato: 'lode-scritto',
  'costruisci-parola': 'lode-costruito',
  'scatole-suoni': 'lode-ascoltato',
  'leggo-capisco': 'lode-letto',
  'scrivi-dito': 'lode-scritto',
  'dura-dolce': 'lode-guardato',
};

/** The praise for a finished session, from its first-try results; undefined for none. */
export function praiseFor(
  gameId: GameId,
  firstTries: readonly boolean[],
  opts: { rested?: boolean } = {},
): PraiseKey | undefined {
  if (opts.rested || firstTries.length === 0) return undefined;
  if (firstTries.includes(false)) return 'lode-riprovato';
  return GAME_PRAISE[gameId] ?? 'lode-ascoltato';
}
