import type { ChildGame } from '../types';
import { BattiSillabeHowTo } from './HowTo';
import { type BattiSillabeRound, buildRound, eligible } from './round';
import { BattiSillabeView } from './View';

export const battiSillabeGame: ChildGame<BattiSillabeRound> = {
  id: 'batti-sillabe',
  track: 'ascolto',
  skill: 'syllable-count',
  // Listening needs no letters, but the session needs words: the first stage that has some.
  minStage: 'm-p-l',
  byEar: true,
  titleKey: 'games.batti-sillabe.title',
  subtitleKey: 'games.batti-sillabe.subtitle',
  icon: '👏',
  allowsPreview: true,
  eligible,
  buildRound,
  HowTo: BattiSillabeHowTo,
  View: BattiSillabeView,
};
