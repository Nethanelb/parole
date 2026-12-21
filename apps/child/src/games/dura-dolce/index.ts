import { t } from '../../i18n';
import { optionLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { DuraDolceLesson } from './Lesson';
import { buildRound, type DuraDolceItem, type DuraDolceRound, eligible, findItem } from './round';
import { DuraDolceView } from './View';

export const duraDolceGame: ChildGame<DuraDolceRound, DuraDolceItem> = {
  id: 'dura-dolce',
  track: 'sillabe',
  skill: 'c-g-rule',
  // Only once the hard and the soft C/G units are taught (the default stage of the soft one).
  minStage: 'c-g-soft',
  titleKey: 'games.dura-dolce.title',
  subtitleKey: 'games.dura-dolce.subtitle',
  icon: '🍬',
  allowsPreview: false,
  itemsFrom: 'custom',
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  buildRound,
  // Parents (2026-12-21): every combination is taught before she plays, and she can go over it
  // again before any later session.
  HowTo: DuraDolceLesson,
  lesson: true,
  demoTaps: (round) =>
    round.kind === 'scrivi'
      ? [optionLabeled(round.correctId)]
      : [
          optionLabeled(
            t(round.correctId === 'dura' ? 'games.dura-dolce.dura' : 'games.dura-dolce.dolce'),
          ),
        ],
  View: DuraDolceView,
};
