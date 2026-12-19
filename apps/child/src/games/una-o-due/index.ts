import { optionLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, eligible, type UnaODueRound } from './round';
import { UnaODueView } from './View';

export const unaODueGame: ChildGame<UnaODueRound> = {
  id: 'una-o-due',
  track: 'parole',
  skill: 'double-letters',
  minStage: 'doubles',
  titleKey: 'games.una-o-due.title',
  subtitleKey: 'games.una-o-due.subtitle',
  icon: '👯',
  // Choosing a spelling of a word she hasn't met is not a sure win.
  allowsPreview: false,
  eligible: (words, pack) => eligible(words, pack),
  buildRound,
  demoTaps: (round) => [optionLabeled(round.correctId)],
  View: UnaODueView,
};
