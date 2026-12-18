import { correctLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, eligible, type QualeParolaRound } from './round';
import { QualeParolaView } from './View';

export const qualeParolaGame: ChildGame<QualeParolaRound> = {
  id: 'quale-parola',
  track: 'ascolto',
  skill: 'minimal-pairs',
  // Listening needs no letters, but the session needs words: the first stage that has some.
  minStage: 'm-p-l',
  byEar: true,
  titleKey: 'games.quale-parola.title',
  subtitleKey: 'games.quale-parola.subtitle',
  icon: '👂',
  allowsPreview: true,
  // Flagged voicing pairs get contrast rounds here (S23).
  playsContrast: true,
  eligible: (items, pack) => eligible(items, pack),
  buildRound,
  demoTaps: correctLabeled,
  View: QualeParolaView,
};
