import type { ChildGame } from '../types';
import { buildRound, type DettatoRound, eligible } from './round';
import { DettatoView } from './View';

export const dettatoGame: ChildGame<DettatoRound> = {
  id: 'dettato',
  track: 'parole',
  skill: 'dictation',
  minStage: 'm-p-l',
  titleKey: 'games.dettato.title',
  subtitleKey: 'games.dettato.subtitle',
  icon: '✏️',
  // Spelling a word she hasn't met yet is not a sure win.
  allowsPreview: false,
  eligible,
  buildRound,
  View: DettatoView,
};
