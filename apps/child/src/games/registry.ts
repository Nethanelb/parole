/** Every game the child app knows; the home menu is generated from this list. */
import { type LessonPack, unitDefs } from '@parole/content';
import { type CurriculumPosition, stageOpen, type TrackId } from '@parole/core';
import { demoGame } from './_demo';
import { battiSillabeGame } from './batti-sillabe';
import { bdpqGame } from './bdpq';
import { cheLetteraGame } from './che-lettera';
import { costruisciParolaGame } from './costruisci-parola';
import { dettatoGame } from './dettato';
import { duraDolceGame } from './dura-dolce';
import { faiRimaGame } from './fai-rima';
import { leggiTrovaGame } from './leggi-trova';
import { leggoCapiscoGame } from './leggo-capisco';
import { primaVocaleGame } from './prima-vocale';
import { qualeParolaGame } from './quale-parola';
import { robotParlaGame } from './robot-parla';
import { scatoleSuoniGame } from './scatole-suoni';
import { scriviDitoGame } from './scrivi-dito';
import { separaParoleGame } from './separa-parole';
import { suonoLetteraGame } from './suono-lettera';
import { trenoSillabeGame } from './treno-sillabe';
import type { AnyGame } from './types';
import { unaODueGame } from './una-o-due';

/** Home screen order. */
export const TRACKS: readonly TrackId[] = ['ascolto', 'lettere', 'sillabe', 'parole', 'frasi'];

/** The demo game exists only in dev and test builds (`vite build --mode test` for e2e). */
const WITH_DEMO = import.meta.env.DEV || import.meta.env.MODE === 'test';

export const GAMES: readonly AnyGame[] = [
  primaVocaleGame,
  qualeParolaGame,
  faiRimaGame,
  battiSillabeGame,
  trenoSillabeGame,
  robotParlaGame,
  suonoLetteraGame,
  scriviDitoGame,
  cheLetteraGame,
  bdpqGame,
  costruisciParolaGame,
  dettatoGame,
  scatoleSuoniGame,
  duraDolceGame,
  unaODueGame,
  leggiTrovaGame,
  leggoCapiscoGame,
  separaParoleGame,
  ...(WITH_DEMO ? [demoGame] : []),
];

/**
 * S22g: the order games open in, one at a time, easy to hard (agreed with the parents,
 * 2026-12-19). Every game of `GAMES` but the demo is here (registry.test.ts checks it).
 */
export const OPENING_ORDER: readonly string[] = [
  'suono-lettera',
  // S26: right after the letter sounds (parents, 2026-12-21).
  'scrivi-dito',
  'prima-vocale',
  'batti-sillabe',
  'robot-parla',
  'fai-rima',
  'quale-parola',
  'treno-sillabe',
  'costruisci-parola',
  'dettato',
  // S25: after the dictation and the first sentences (agreed with the parents, 2026-12-20).
  'scatole-suoni',
  // S26: once C and G, hard and soft, are taught.
  'dura-dolce',
  'che-lettera',
  'bdpq',
  'leggi-trova',
  'leggo-capisco',
  'separa-parole',
  'una-o-due',
];

export function findGame(id: string, games: readonly AnyGame[] = GAMES): AnyGame | undefined {
  return games.find((g) => g.id === id);
}

/** The part of a pack that says which games are open: its steps and units. */
export type StagedPack = Pick<LessonPack, 'curriculum' | 'units'>;

/**
 * True when the game whose first default stage is `minStage` is open at her step (core's
 * `stageOpen`: every unit of the earlier stages reached, and one of `minStage`'s). On the
 * default order: her stage is at or after `minStage`. Unknown stages count as not reached.
 */
export function stageReached(
  minStage: string,
  position: CurriculumPosition,
  pack: StagedPack,
): boolean {
  const at = pack.curriculum.find((s) => s.id === position.stageId)?.order;
  if (at === undefined) return false;
  const reached = new Set(pack.curriculum.filter((s) => s.order <= at).flatMap((s) => s.units));
  return stageOpen(unitDefs(pack), minStage, reached);
}

/** The first step of `pack` at which the game opens (test mode plays a game there). */
export function firstOpenStep(minStage: string, pack: StagedPack): string | undefined {
  return pack.curriculum
    .slice()
    .sort((a, b) => a.order - b.order)
    .find((s) => stageReached(minStage, { stageId: s.id, setBy: 'auto', ts: 0 }, pack))?.id;
}

/**
 * The step one game plays at (S22d): its own step (`ownStep`, data's `Positions.game`). A game
 * that another game's Sfida opened, still below its own first step, plays at that first step.
 */
export function stepForGame(
  game: Pick<AnyGame, 'minStage'>,
  ownStep: CurriculumPosition,
  pack: StagedPack,
): CurriculumPosition {
  if (stageReached(game.minStage, ownStep, pack)) return ownStep;
  const first = firstOpenStep(game.minStage, pack);
  return first ? { ...ownStep, stageId: first, setBy: 'auto' } : ownStep;
}

/**
 * S22g: whether a game has something she can do at her own step (`mine`): a listening game
 * always does; a reading game once her step reaches its `minStage`.
 */
export function gameReady(
  game: Pick<AnyGame, 'minStage' | 'byEar'>,
  mine: CurriculumPosition,
  pack: StagedPack,
): boolean {
  return !!game.byEar || stageReached(game.minStage, mine, pack);
}

/**
 * The games of a track she has what she needs for at her own step (`gameReady`); which of
 * them are open is the one-at-a-time order's job (`session/availability.ts`).
 */
export function gamesForTrack(
  track: TrackId,
  position: CurriculumPosition,
  pack: StagedPack,
  games: readonly AnyGame[] = GAMES,
): AnyGame[] {
  return games.filter((g) => g.track === track && gameReady(g, position, pack));
}
