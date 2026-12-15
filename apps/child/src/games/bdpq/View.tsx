import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { BdpqRound } from './round';

export function BdpqView({ round, onAnswer }: GameViewProps<BdpqRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  const see = round.mode === 'see';
  return (
    <div class="game-bdpq">
      {see ? (
        <div
          class="pic big-letter"
          role="img"
          aria-label={t('games.bdpq.letter', { letter: round.letter })}
        >
          <ColoredWord text={round.letter} lang="it" isVowel={italianVowel} />
        </div>
      ) : (
        <div class="pic" aria-hidden="true">
          🔊
        </div>
      )}
      <p class="game-question">{t(see ? 'games.bdpq.see' : 'games.bdpq.hear')}</p>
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
