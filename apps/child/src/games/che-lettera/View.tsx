import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { CheLetteraRound } from './round';

export function CheLetteraView({ round, onAnswer }: GameViewProps<CheLetteraRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-che-lettera">
      <div class="pic" role="img" aria-label={round.revealText}>
        {picture(round.emoji)}
      </div>
      <p class="game-question">{t('games.che-lettera.question')}</p>
      <div class="game-options">
        {round.choices.map((c) => (
          <span key={c.id} class={`letter-option${shaking === c.id ? ' shake' : ''}`}>
            <Option
              word={<ColoredWord text={c.text} lang="it" isVowel={italianVowel} />}
              label={c.text}
              onSelect={() => choose(c.id)}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
