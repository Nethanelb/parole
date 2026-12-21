import type { ChildGame } from '../types';
import { ScriviHowTo } from './HowTo';
import { buildRound, eligible, findItem, type ScriviItem, type ScriviRound } from './round';
import { ScriviView } from './View';

export const scriviDitoGame: ChildGame<ScriviRound, ScriviItem> = {
  id: 'scrivi-dito',
  track: 'lettere',
  skill: 'letter-writing',
  // From the vowels: A E I O U are letters to write too.
  minStage: 'vowels',
  titleKey: 'games.scrivi-dito.title',
  subtitleKey: 'games.scrivi-dito.subtitle',
  icon: '✍️',
  // Writing a letter she hasn't met is not a sure win: no preview (parents, 2026-12-21).
  allowsPreview: false,
  itemsFrom: 'custom',
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  buildRound,
  // A hand can't trace by tapping: its own demo draws the strokes.
  HowTo: ScriviHowTo,
  View: ScriviView,
};
