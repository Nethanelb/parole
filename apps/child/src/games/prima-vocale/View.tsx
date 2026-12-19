import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { PrimaVocaleRound } from './round';

/** The picture and the vowels to tap: nothing to read but the vowels themselves. */
export function PrimaVocaleView({ round, onAnswer }: GameViewProps<PrimaVocaleRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-prima-vocale">
      <div class="pic" role="img" aria-label={t('games.prima-vocale.picture')}>
        {picture(round.emoji)}
      </div>
      <p class="game-question">{t('games.prima-vocale.question')}</p>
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
