import type { ChildGame } from '../types';
import { buildRound, eligible, type FaiRimaRound } from './round';
import { FaiRimaView } from './View';

export const faiRimaGame: ChildGame<FaiRimaRound> = {
  id: 'fai-rima',
  track: 'ascolto',
  skill: 'rhyme',
  // Listening, but sessions need rhyming words she can read: m-p-l has only "mela".
  minStage: 's-t-n',
  titleKey: 'games.fai-rima.title',
  subtitleKey: 'games.fai-rima.subtitle',
  icon: '🎵',
  allowsPreview: true,
  eligible: (items, pack) => eligible(items, pack),
  buildRound,
  View: FaiRimaView,
};
