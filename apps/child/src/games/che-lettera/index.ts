import { optionLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, type CheLetteraRound, eligible } from './round';
import { CheLetteraView } from './View';

export const cheLetteraGame: ChildGame<CheLetteraRound> = {
  id: 'che-lettera',
  track: 'lettere',
  skill: 'letter-confusion',
  // The first stage where both letters of a pair are known (M from m-p-l, N from s-t-n).
  minStage: 's-t-n',
  titleKey: 'games.che-lettera.title',
  subtitleKey: 'games.che-lettera.subtitle',
  icon: '🔤',
  allowsPreview: false,
  eligible: (items, pack) => eligible(items, pack),
  buildRound,
  demoTaps: (round) => [
    optionLabeled(round.choices.find((c) => c.id === round.correctId)?.text ?? ''),
  ],
  View: CheLetteraView,
};
