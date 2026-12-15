import { Option } from '@parole/ui';
import { t } from '../../i18n';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { LeggiTrovaRound } from './round';

export function LeggiTrovaView({ round, onAnswer }: GameViewProps<LeggiTrovaRound>) {
  const [shaking, shake] = useShake();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
  };
  return (
    <div class="game-leggi-trova">
      {/* Every other word in another colour, so the words stand apart (the prototype's altWords). */}
      <p class="sentence" lang="it">
        {round.words.map((w, i) => (
          // Words are positions in the sentence, so the index is part of the key.
          <span key={`${i}-${w}`} class={i % 2 ? 'sentence-w2' : 'sentence-w1'}>
            {w}
            {i < round.words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </p>
      <p class="game-question">{t('games.leggi-trova.question')}</p>
      <div class="game-options">
        {round.choices.map((c) => (
          <span key={c.id} data-choice={c.id} class={shaking === c.id ? 'shake' : undefined}>
            <Option emoji={c.emoji} label={c.label} onSelect={() => choose(c.id)} />
          </span>
        ))}
      </div>
    </div>
  );
}
