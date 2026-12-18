import { ColoredWord, Option } from '@parole/ui';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { RobotParlaRound } from './round';

/**
 * Pictures only: she blends the sounds she hears, she doesn't read the word. A check round at
 * level ≥ 2 shows the written words instead (no picture to remember).
 */
export function RobotParlaView({ round, onAnswer }: GameViewProps<RobotParlaRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-robot-parla">
      <div class="pic robot" role="img" aria-label={t('games.robot-parla.robot')}>
        🤖
      </div>
      <p class="game-question">{t('games.robot-parla.question')}</p>
      <div class="game-options">
        {round.choices.map((c) => (
          <span key={c.id} class={shaking === c.id ? 'shake' : undefined}>
            <Option
              emoji={c.emoji ? picture(c.emoji) : undefined}
              word={
                c.emoji ? undefined : (
                  <ColoredWord text={c.label} lang="it" isVowel={italianVowel} />
                )
              }
              label={c.label}
              onSelect={() => choose(c.id)}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
