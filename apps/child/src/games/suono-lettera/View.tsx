import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { SuonoLetteraRound } from './round';

export function SuonoLetteraView({ round, onAnswer }: GameViewProps<SuonoLetteraRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-suono-lettera">
      <div class="pic" aria-hidden="true">
        👂
      </div>
      <p class="game-question">{t('games.suono-lettera.question')}</p>
      <div class="game-options">
        {round.choices.map((c) => (
          <span key={c} class={`letter-option${shaking === c ? ' shake' : ''}`}>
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
