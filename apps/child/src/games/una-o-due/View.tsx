import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { UnaODueRound } from './round';

export function UnaODueView({ round, onAnswer }: GameViewProps<UnaODueRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-una-o-due">
      <div class="pic" aria-hidden="true">
        {picture(round.emoji)}
      </div>
      <p class="game-question">{t('games.una-o-due.question')}</p>
      <div class="game-options">
        {round.choices.map((c) => (
          <span key={c} class={`word-option${shaking === c ? ' shake' : ''}`}>
            <Option
              word={<ColoredWord text={c} lang="it" isVowel={italianVowel} />}
              label={c}
              onSelect={() => choose(c)}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
