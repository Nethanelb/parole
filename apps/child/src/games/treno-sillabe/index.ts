import { t } from '../../i18n';
import type { ChildGame } from '../types';
import {
  buildRound,
  eligible,
  findItem,
  meetCard,
  sameAs,
  type TrenoItem,
  type TrenoRound,
} from './round';
import { TrenoSillabeView } from './View';

export const trenoSillabeGame: ChildGame<TrenoRound, TrenoItem> = {
  id: 'treno-sillabe',
  track: 'sillabe',
  skill: 'syllable-reading',
  // The first consonants (m p l) make the first syllables.
  minStage: 'm-p-l',
  titleKey: 'games.treno-sillabe.title',
  subtitleKey: 'games.treno-sillabe.subtitle',
  icon: '🚂',
  // The next stage's consonant comes in through a meet round (core's custom preview).
  allowsPreview: true,
  itemsFrom: 'custom',
  eligible: (words, pack) => eligible(words, pack),
  findItem,
  sameAs,
  buildRound,
  meetCard: (item, pack) => meetCard(item, pack, (syl) => t('meet.syllable', { syl })),
  // Build: hook the right carriage. Read: listen to each sound, then pick the right one.
  demoTaps: (round) =>
    round.kind === 'build'
      ? [`[data-choice="${round.correctId}"] .p-option`]
      : [
          ...round.choices.map((c) => `[data-choice="${c.id}"] .sound-play`),
          `[data-choice="${round.correctId}"] .sound-pick`,
        ],
  View: TrenoSillabeView,
};
