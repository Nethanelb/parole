import { ColoredWord, Option, TapButton } from '@parole/ui';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { TrenoRound } from './round';

const Colored = ({ text }: { text: string }) => (
  <ColoredWord text={text} lang="it" isVowel={italianVowel} />
);

export function TrenoSillabeView({ round, onAnswer, playClip }: GameViewProps<TrenoRound>) {
  const [shaking, shake] = useShake();
  const [hooked, setHooked] = useState<string | undefined>();
  const choose = (id: string) => {
    const outcome = onAnswer(id);
    if (outcome === 'retry') shake(id);
    else setHooked(id);
  };

  if (round.kind === 'build') {
    const carriage = round.choices.find((c) => c.id === hooked);
    return (
      <div class="game-treno-sillabe">
        <p class="game-question">{t('games.treno-sillabe.buildQuestion')}</p>
        <div
          class="train"
          role="img"
          aria-label={t('games.treno-sillabe.train', { syl: hooked ?? round.consonant })}
        >
          <span class="engine" aria-hidden="true">
            <span class="engine-icon">🚂</span>
            <span class="engine-letter">
              <Colored text={round.consonant} />
            </span>
          </span>
          {carriage ? (
            <span class="carriage hooked" aria-hidden="true">
              <Colored text={carriage.vowel} />
            </span>
          ) : null}
        </div>
        <div class="game-options carriages">
          {round.choices
            .filter((c) => c.id !== hooked)
            .map((c) => (
              <span
                key={c.id}
                data-choice={c.id}
                class={`carriage-option${shaking === c.id ? ' shake' : ''}`}
              >
                <Option
                  word={<Colored text={c.vowel} />}
                  label={t('games.treno-sillabe.carriage', { vowel: c.vowel })}
                  onSelect={() => choose(c.id)}
                />
              </span>
            ))}
        </div>
      </div>
    );
  }

  return (
    <div class="game-treno-sillabe">
      <p class="syllable-card" lang="it">
        <Colored text={round.syllable} />
      </p>
      <p class="game-question">{t('games.treno-sillabe.readQuestion')}</p>
      <div class="game-options sounds">
        {round.choices.map((c, i) => {
          const n = String(i + 1);
          return (
            <div
              key={c.id}
              data-choice={c.id}
              class={`sound-choice${shaking === c.id ? ' shake' : ''}${hooked === c.id ? ' picked' : ''}`}
            >
              <TapButton
                class="sound-play"
                aria-label={t('games.treno-sillabe.play', { n })}
                onClick={() => void playClip(c.clipId)}
              >
                <span aria-hidden="true">🔊</span> {n}
              </TapButton>
              <TapButton
                class="sound-pick"
                aria-label={t('games.treno-sillabe.pick', { n })}
                onClick={() => choose(c.id)}
              >
                <span aria-hidden="true">👍</span>
              </TapButton>
            </div>
          );
        })}
      </div>
    </div>
  );
}
