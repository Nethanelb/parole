/**
 * Scrivi col dito: the example word's picture and the letter to trace (`<Trace>`). A stroke that
 * fades is a retry (the runner says the letter again); the last stroke wins the round.
 */
import { Trace } from '@parole/ui';
import { t } from '../../i18n';
import { picture } from '../picture';
import type { GameViewProps } from '../types';
import { FADED, type ScriviRound, TRACED } from './round';

export function ScriviView({ round, onAnswer, onSkip }: GameViewProps<ScriviRound>) {
  return (
    <div class="game-scrivi">
      {round.emoji ? (
        <div class="pic pic-small" aria-hidden="true">
          {picture(round.emoji)}
        </div>
      ) : null}
      <Trace
        strokes={round.strokes}
        guide={round.guide}
        tone={round.tone}
        label={t('games.scrivi-dito.pad', { letter: round.shown })}
        skipLabel={t('games.scrivi-dito.skip')}
        onStroke={(_, counted) => {
          if (!counted) onAnswer(FADED);
        }}
        onDone={() => onAnswer(TRACED)}
        {...(onSkip ? { onSkip } : {})}
      />
    </div>
  );
}
