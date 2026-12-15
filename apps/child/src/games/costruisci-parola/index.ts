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
  View: CostruisciView,
};
