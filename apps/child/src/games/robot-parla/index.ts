import { correctLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, eligible, type RobotParlaRound } from './round';
import { RobotParlaView } from './View';

export const robotParlaGame: ChildGame<RobotParlaRound> = {
  id: 'robot-parla',
  track: 'ascolto',
  skill: 'blending',
  // Blending needs letter sounds and words: the first stage that has words.
  minStage: 'm-p-l',
  byEar: true,
  titleKey: 'games.robot-parla.title',
  subtitleKey: 'games.robot-parla.subtitle',
  icon: '🤖',
  allowsPreview: true,
  eligible: (items, pack) => eligible(items, pack),
  buildRound,
  demoTaps: correctLabeled,
  View: RobotParlaView,
};
