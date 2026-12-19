import { tileLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, type CostruisciRound, eligible } from './round';
import { CostruisciView } from './View';

export const costruisciParolaGame: ChildGame<CostruisciRound> = {
  id: 'costruisci-parola',
  track: 'sillabe',
  skill: 'syllable-building',
  minStage: 'm-p-l',
  titleKey: 'games.costruisci-parola.title',
  subtitleKey: 'games.costruisci-parola.subtitle',
  icon: '🧩',
  allowsPreview: false,
  eligible,
  buildRound,
  // The syllables in the word's order (a tile's id is its position).
  demoTaps: (round) =>
    round.tiles
      .slice()
      .sort((a, b) => Number(a.id) - Number(b.id))
      .map((tile) => tileLabeled(tile.text)),
  View: CostruisciView,
};
