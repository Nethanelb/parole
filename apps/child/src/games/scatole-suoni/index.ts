import { tileLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import { buildRound, eligible, type ScatoleRound } from './round';
import { ScatoleView } from './View';

export const scatoleSuoniGame: ChildGame<ScatoleRound> = {
  id: 'scatole-suoni',
  track: 'parole',
  skill: 'segmenting',
  // Simply decodable words with a picture: the first stage that has words.
  minStage: 'm-p-l',
  titleKey: 'games.scatole-suoni.title',
  subtitleKey: 'games.scatole-suoni.subtitle',
  icon: '🧺',
  // Spelling a word she hasn't met yet is not a sure win.
  allowsPreview: false,
  eligible: (items, pack) => eligible(items, pack),
  buildRound,
  // Each box's right letter in turn (only the current box's tiles are on screen).
  demoTaps: (round) => round.boxes.map((b) => tileLabeled(b.letter)),
  View: ScatoleView,
};
