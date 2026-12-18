import { Option } from '@parole/ui';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { BattiSillabeRound } from './round';

export function BattiSillabeView({ round, onAnswer }: GameViewProps<BattiSillabeRound>) {
  const [shaking, shake] = useShake();
  const [won, setWon] = useState(false);
  const choose = (id: string) => {
    const outcome = onAnswer(id);
    if (outcome === 'retry') shake(id);
    else setWon(true);
  };
  return (
    <div class="game-batti-sillabe">
      <div class="pic" role="img" aria-label={round.text}>
        {picture(round.emoji)}
      </div>
      <p class="game-question">{t('games.batti-sillabe.question')}</p>
      <div class="game-options">
        {round.choices.map((c) => (
          <span key={c} class={`letter-option${shaking === c ? ' shake' : ''}`}>
            <Option word={c} label={c} onSelect={() => choose(c)} />
          </span>
        ))}
      </div>
      {won ? (
        // One clap per syllable, one after the other; reduced motion shows them all at once.
        <p
          class="claps"
          role="img"
          aria-label={t('games.batti-sillabe.claps', { n: round.syllables.length })}
        >
          {round.syllables.map((s, i) => (
            <span key={`${i}-${s}`} class="clap" style={{ animationDelay: `${i * 0.45}s` }}>
              👏
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
