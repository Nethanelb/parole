import { optionLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { type BdpqItem, type BdpqRound, buildRound, eligible, findItem, ROUNDS } from './round';
import { BdpqView } from './View';

export const bdpqGame: ChildGame<BdpqRound, BdpqItem> = {
  id: 'bdpq',
  track: 'lettere',
  skill: 'mirror-letters',
  // From the stage that teaches b and d (p comes earlier, q later: as in the prototype, all four
  // shapes are played from the start).
  minStage: 'r-d-f-v-b',
  titleKey: 'games.bdpq.title',
  subtitleKey: 'games.bdpq.subtitle',
  icon: '🪞',
  allowsPreview: false,
  itemsFrom: 'custom',
  sessionLength: ROUNDS,
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  buildRound,
  demoTaps: (round) => [optionLabeled(round.correctId)],
  View: BdpqView,
};
