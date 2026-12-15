import { TapButton } from '@parole/ui';
import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import { answerOf, hintGap, type SeparaRound, toggleGap } from './round';

export function SeparaParoleView({ round, onAnswer }: GameViewProps<SeparaRound>) {
  const [gaps, setGaps] = useState<number[]>([]);
  const [hint, setHint] = useState<number | undefined>();
  const [shaking, shake] = useShake();
  const { letters } = round;

  const toggle = (i: number) => {
    setGaps((g) => toggleGap(g, i, letters.length));
    if (hint === i) setHint(undefined);
  };
  const done = () => {
    if (onAnswer(answerOf(letters, gaps)) === 'retry') {
      shake('sentence');
      setHint(hintGap(gaps, round.gaps));
    }
  };

  return (
    <div class="game-separa-parole">
      <p class="game-question">{t('games.separa-parole.question')}</p>
      <fieldset class={`joined${shaking === 'sentence' ? ' shake' : ''}`} lang="it">
        <legend class="p-sr">
          {t('games.separa-parole.sentence')}: {letters.join('')}
        </legend>
        {letters.map((ch, i) => (
          // Letters are positions in the sentence: the index is the key.
          <Fragment key={i}>
            {i > 0 ? (
              <button
                type="button"
                class={`gap${gaps.includes(i) ? ' on' : ''}${hint === i ? ' gap-hint' : ''}`}
                data-gap={i}
                aria-pressed={gaps.includes(i)}
                aria-label={t('games.separa-parole.gap', {
                  before: letters[i - 1] ?? '',
                  after: ch,
                })}
                onClick={() => toggle(i)}
              >
                <span aria-hidden="true" class="gap-mark" />
              </button>
            ) : null}
            <span
              class={`joined-letter ${italianVowel(ch) ? 'p-vow' : 'p-con'}`}
              aria-hidden="true"
            >
              {ch}
            </span>
          </Fragment>
        ))}
      </fieldset>
      <TapButton variant="primary" class="separa-done" onClick={done}>
        <span aria-hidden="true">✅</span> {t('games.separa-parole.done')}
      </TapButton>
    </div>
  );
}
