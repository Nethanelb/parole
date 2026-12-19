import { correctLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, eligible, type FaiRimaRound } from './round';
import { FaiRimaView } from './View';

export const faiRimaGame: ChildGame<FaiRimaRound> = {
  id: 'fai-rima',
  track: 'ascolto',
  skill: 'rhyme',
  // Rhyming pictures: m-p-l has only "mela". Played by ear (S22f), it opens once Batti le
  // sillabe has had good sessions: hearing syllables comes before hearing rhymes.
  minStage: 's-t-n',
  opensAfter: { gameId: 'batti-sillabe', good: 3 },
  titleKey: 'games.fai-rima.title',
  subtitleKey: 'games.fai-rima.subtitle',
  icon: '🎵',
  allowsPreview: true,
  eligible: (items, pack) => eligible(items, pack),
  buildRound,
  demoTaps: correctLabeled,
  View: FaiRimaView,
};
