import type { ChildGame } from '../types';
import { buildRound, eligible, findItem, type VeroFalsoItem, type VeroFalsoRound } from './round';
import { VeroFalsoView } from './View';

export const veroFalsoGame: ChildGame<VeroFalsoRound, VeroFalsoItem> = {
  id: 'vero-falso',
  track: 'frasi',
  skill: 'sentence-reading',
  // S25: the first stage with 4 sentence pairs she can read (M P L has 4).
  minStage: 'm-p-l',
  titleKey: 'games.vero-falso.title',
  subtitleKey: 'games.vero-falso.subtitle',
  icon: '👍',
  allowsPreview: false,
  itemsFrom: 'custom',
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  buildRound,
  // The thumb that is right for this round.
  demoTaps: (round) => [`[data-choice="${round.correctId}"] button`],
  View: VeroFalsoView,
};
