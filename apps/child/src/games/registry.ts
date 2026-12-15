/** Every game the child app knows; the home menu is generated from this list. */
import type { CurriculumPosition, PackStage, TrackId } from '@parole/core';
import { demoGame } from './_demo';
import { battiSillabeGame } from './batti-sillabe';
import { bdpqGame } from './bdpq';
import { cheLetteraGame } from './che-lettera';
import { costruisciParolaGame } from './costruisci-parola';
import { dettatoGame } from './dettato';
import { faiRimaGame } from './fai-rima';
import { leggiTrovaGame } from './leggi-trova';
import { qualeParolaGame } from './quale-parola';
import { robotParlaGame } from './robot-parla';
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
  qualeParolaGame,
  faiRimaGame,
  battiSillabeGame,
  trenoSillabeGame,
  robotParlaGame,
  suonoLetteraGame,
  cheLetteraGame,
  bdpqGame,
  costruisciParolaGame,
  dettatoGame,
  unaODueGame,
  leggiTrovaGame,
  separaParoleGame,
  ...(WITH_DEMO ? [demoGame] : []),
];

export function findGame(id: string, games: readonly AnyGame[] = GAMES): AnyGame | undefined {
  return games.find((g) => g.id === id);
}

/** True when her current stage is at or after `minStage`. Unknown stages count as not reached. */
export function stageReached(
  minStage: string,
  position: CurriculumPosition,
  curriculum: readonly PackStage[],
): boolean {
  const order = (id: string) => curriculum.find((s) => s.id === id)?.order;
  const need = order(minStage);
  const have = order(position.stageId);
  return need !== undefined && have !== undefined && have >= need;
}

/** The games of a track she can play now: games whose `minStage` is later than hers are hidden. */
export function gamesForTrack(
  track: TrackId,
  position: CurriculumPosition,
  curriculum: readonly PackStage[],
  games: readonly AnyGame[] = GAMES,
): AnyGame[] {
  return games.filter((g) => g.track === track && stageReached(g.minStage, position, curriculum));
}
