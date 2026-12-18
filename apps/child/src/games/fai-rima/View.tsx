import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { FaiRimaRound } from './round';

export function FaiRimaView({ round, onAnswer }: GameViewProps<FaiRimaRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-fai-rima">
      <div class="target">
        {round.target.emoji ? (
          <div class="pic" aria-hidden="true">
            {picture(round.target.emoji)}
          </div>
        ) : null}
        <p class="target-word">
          <ColoredWord text={round.target.label} lang="it" isVowel={italianVowel} />
        </p>
      </div>
      <p class="game-question">{t('games.fai-rima.question', { word: round.target.label })}</p>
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
