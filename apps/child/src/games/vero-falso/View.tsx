/**
 * Vero o falso?: the picture, the sentence (every other word in another colour), 👍 and 👎.
 * After the win on a false sentence the true one takes its place, the changed word boxed.
 */
import { ColoredWord, TapButton } from '@parole/ui';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import { FALSE_ID, TRUE_ID, type VeroFalsoRound } from './round';

function Sentence({ words, boxed }: { words: readonly string[]; boxed?: number }) {
  return (
    <p class="sentence" lang="it">
      {words.map((w, i) => (
        // Words are positions in the sentence, so the index is part of the key.
        <span key={`${i}-${w}`} class={i % 2 ? 'sentence-w2' : 'sentence-w1'}>
          {i === boxed ? (
            <span class="vf-changed">
              <ColoredWord text={w} lang="it" isVowel={italianVowel} />
            </span>
          ) : (
            w
          )}
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

export function VeroFalsoView({ round, onAnswer }: GameViewProps<VeroFalsoRound>) {
  const [shaking, shake] = useShake();
  const [won, setWon] = useState(false);
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
    else setWon(true);
  };
  const button = (id: string, emoji: string) => (
    <span data-choice={id} class={shaking === id ? 'shake' : undefined}>
      <TapButton
        class="vf-btn"
        aria-label={t(id === TRUE_ID ? 'games.vero-falso.true' : 'games.vero-falso.false')}
        onClick={() => choose(id)}
      >
        <span aria-hidden="true">{emoji}</span>
      </TapButton>
    </span>
  );
  return (
    <div class="game-vero-falso">
      <div class="pic" role="img" aria-label={round.pictureWord}>
        {picture(round.emoji)}
      </div>
      {won && round.truth ? (
        // The true sentence takes the false one's place, the changed word boxed.
        <div class="vf-truth">
          <span class="p-sr">{t('games.vero-falso.truth')}</span>
          <Sentence words={round.truth.words} boxed={round.truth.changed} />
        </div>
      ) : (
        <Sentence words={round.words} />
      )}
      <p class="game-question">{t('games.vero-falso.question')}</p>
      <div class="vf-buttons">
        {button(TRUE_ID, '👍')}
        {button(FALSE_ID, '👎')}
      </div>
    </div>
  );
}
