import { tileLabeled } from '../demo/taps';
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
  // The word's letters in order (`a0`, `a1`…; distractors are `d…`).
  demoTaps: (round) =>
    round.tiles
      .filter((tile) => tile.id.startsWith('a'))
      .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))
      .map((tile) => tileLabeled(tile.letter)),
  View: DettatoView,
};
