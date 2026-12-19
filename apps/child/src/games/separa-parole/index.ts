import type { ChildGame } from '../types';
import { buildRound, eligible, findItem, type SeparaItem, type SeparaRound } from './round';
import { SeparaParoleView } from './View';

export const separaParoleGame: ChildGame<SeparaRound, SeparaItem> = {
  id: 'separa-parole',
  track: 'frasi',
  skill: 'word-boundaries',
  // The first stage with 4 sentences she can read (as Leggi e trova).
  minStage: 'c-g-hard',
  titleKey: 'games.separa-parole.title',
  subtitleKey: 'games.separa-parole.subtitle',
  icon: '✂️',
  allowsPreview: false,
  itemsFrom: 'custom',
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  buildRound,
  // A tap between the words, then ✅.
  demoTaps: (round) => [...round.gaps.map((i) => `[data-gap="${i}"]`), '.separa-done'],
  View: SeparaParoleView,
};
