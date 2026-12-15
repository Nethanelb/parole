import { Option } from '@parole/ui';
import { t } from '../../i18n';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { RobotParlaRound } from './round';

/** Pictures only: she blends the sounds she hears, she doesn't read the word. */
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
            <Option emoji={c.emoji} label={c.label} onSelect={() => choose(c.id)} />
          </span>
        ))}
      </div>
    </div>
  );
}
