import { optionLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import {
  buildRound,
  eligible,
  findItem,
  type PrimaVocaleItem,
  type PrimaVocaleRound,
} from './round';
import { PrimaVocaleView } from './View';

export const primaVocaleGame: ChildGame<PrimaVocaleRound, PrimaVocaleItem> = {
  id: 'prima-vocale',
  track: 'lettere',
  skill: 'first-sound',
  minStage: 'vowels',
  // A listening game (S22g): any picture word, whatever her letters.
  byEar: true,
  titleKey: 'games.prima-vocale.title',
  subtitleKey: 'games.prima-vocale.subtitle',
  icon: '🅰️',
  itemsFrom: 'custom',
  allowsPreview: false,
  eligible: (items, pack) => eligible(items, pack),
  findItem,
  buildRound,
  demoTaps: (round) => [optionLabeled(round.correctId)],
  View: PrimaVocaleView,
};
