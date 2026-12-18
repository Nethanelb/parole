import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { BdpqRound } from './round';

export function BdpqView({ round, onAnswer }: GameViewProps<BdpqRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-bdpq">
      {round.emoji ? (
        <div class="pic" role="img" aria-label={round.revealText}>
          {picture(round.emoji)}
        </div>
      ) : (
        <div class="pic" aria-hidden="true">
          🔊
        </div>
      )}
      <p class="game-question">{t('games.bdpq.question')}</p>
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
