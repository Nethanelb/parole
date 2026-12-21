import { tileLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, eligible, findItem, type LeggoItem, type LeggoRound } from './round';
import { LeggoCapiscoView } from './View';

export const leggoCapiscoGame: ChildGame<LeggoRound, LeggoItem> = {
  id: 'leggo-capisco',
  track: 'frasi',
  skill: 'sentence-reading',
  // The first stage with sentences she can read (M P L has 4).
  minStage: 'm-p-l',
  titleKey: 'games.leggo-capisco.title',
  subtitleKey: 'games.leggo-capisco.subtitle',
  icon: '📖',
  allowsPreview: false,
  itemsFrom: 'custom',
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  buildRound,
  // The right answer, or the tiles in the sentence's order (a tile's id is its position).
  demoTaps: (round) =>
    round.kind === 'scrivi'
      ? round.tiles
          .slice()
          .sort((a, b) => Number(a.id) - Number(b.id))
          .map((tile) => tileLabeled(tile.text))
      : [`[data-choice=${JSON.stringify(round.correctId)}] button`],
  View: LeggoCapiscoView,
};
