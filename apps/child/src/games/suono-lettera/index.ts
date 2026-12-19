import { t } from '../../i18n';
import { optionLabeled } from '../demo/taps';
import type { ChildGame } from '../types';
import {
  buildRound,
  eligible,
  findItem,
  meetCard,
  type SuonoLetteraItem,
  type SuonoLetteraRound,
} from './round';
import { SuonoLetteraView } from './View';

export const suonoLetteraGame: ChildGame<SuonoLetteraRound, SuonoLetteraItem> = {
  id: 'suono-lettera',
  track: 'lettere',
  skill: 'letter-sound',
  // From the very first stage: the vowels are letters too (this replaces "La vocale giusta").
  minStage: 'vowels',
  titleKey: 'games.suono-lettera.title',
  subtitleKey: 'games.suono-lettera.subtitle',
  icon: '🔤',
  // Letters of the next stages come in through a meet round (core's custom preview).
  allowsPreview: true,
  itemsFrom: 'custom',
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  buildRound,
  meetCard: (item, pack, variant) =>
    meetCard(
      item,
      pack,
      (key, value) =>
        key === 'letter' ? t('meet.letter', { letter: value }) : t('meet.word', { word: value }),
      variant,
    ),
  demoTaps: (round) => [optionLabeled(round.correctId)],
  View: SuonoLetteraView,
};
