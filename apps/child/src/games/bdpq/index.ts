import { optionLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import {
  type BdpqItem,
  type BdpqRound,
  buildRound,
  eligible,
  findItem,
  mirrored,
  ROUNDS,
} from './round';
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
  // S23: b and d (p and q) never in back-to-back rounds.
  apart: (a, b) => mirrored(a, b),
  buildRound,
  demoTaps: (round) => [optionLabeled(round.correctId)],
  View: BdpqView,
};
