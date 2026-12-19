import { correctLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, eligible, findItem, type LeggiTrovaRound, type SentenceItem } from './round';
import { LeggiTrovaView } from './View';

export const leggiTrovaGame: ChildGame<LeggiTrovaRound, SentenceItem> = {
  id: 'leggi-trova',
  track: 'frasi',
  skill: 'reading',
  // The first stage with 4 readable sentences (r-d-f-v-b has only 2: a session would be ABABAB).
  minStage: 'c-g-hard',
  titleKey: 'games.leggi-trova.title',
  subtitleKey: 'games.leggi-trova.subtitle',
  icon: '📖',
  allowsPreview: false,
  itemsFrom: 'custom',
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  buildRound,
  demoTaps: correctLabeled,
  View: LeggiTrovaView,
};
