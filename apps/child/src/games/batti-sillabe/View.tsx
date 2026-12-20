import { ColoredWord, Option } from '@parole/ui';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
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
        // S24: after the win, each syllable written with its clap under it, one after the other
        // (in step with the syllable-by-syllable clip); reduced motion shows them all at once.
        // Nothing is written before: the syllables would give the count away.
        <p
          class="claps"
          role="img"
          lang="it"
          aria-label={t('games.batti-sillabe.claps', { n: round.syllables.length })}
        >
          {round.syllables.map((s, i) => (
            <span key={`${i}-${s}`} class="clap" style={{ animationDelay: `${i * 0.45}s` }}>
              <span class="clap-syllable">
                <ColoredWord text={s} lang="it" isVowel={italianVowel} />
              </span>
              <span aria-hidden="true">👏</span>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
