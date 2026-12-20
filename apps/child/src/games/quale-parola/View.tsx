import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { QualeParolaRound } from './round';

export function QualeParolaView({ round, onAnswer }: GameViewProps<QualeParolaRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-quale-parola" data-contrast={round.pair}>
      <p class="game-question">{t('games.quale-parola.question')}</p>
      <div class="game-options">
        {round.choices.map((c) => (
          <span key={c.id} class={shaking === c.id ? 'shake' : undefined}>
            <Option
              emoji={picture(c.emoji)}
              word={<ColoredWord text={c.label} lang="it" isVowel={italianVowel} />}
              label={c.label}
              onSelect={() => choose(c.id)}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
