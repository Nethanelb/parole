/**
 * Dura o dolce?: `leggi` rounds show the word with its start boxed and two big buttons, 🪨 dura
 * and 🍬 dolce, each lighting up as it is said; after the right one the picture appears.
 * `scrivi` rounds show the picture and two spellings of the start (CHI / CI). No red, no ✗.
 */
import { ColoredWord, Option } from '@parole/ui';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { DuraDolceRound } from './round';

export const ANSWER_ICONS: Record<string, string> = { dura: '🪨', dolce: '🍬' };

export function DuraDolceView({ round, onAnswer, saying }: GameViewProps<DuraDolceRound>) {
  const [shaking, shake] = useShake();
  const [won, setWon] = useState(false);
  const choose = (id: string) => {
    const r = onAnswer(id);
    if (r === 'retry') shake(id);
    else setWon(true);
  };
  const colored = (text: string) => <ColoredWord text={text} lang="it" isVowel={italianVowel} />;
  if (round.kind === 'scrivi')
    return (
      <div class="game-dura-dolce">
        <div class="pic" role="img" aria-label={round.text}>
          {picture(round.emoji)}
        </div>
        <p class="game-question">{t('games.dura-dolce.questionWrite')}</p>
        <div class="game-options">
          {(round.choices ?? []).map((c) => (
            <span key={c} class={`letter-option${shaking === c ? ' shake' : ''}`}>
              <Option word={colored(c)} label={c} onSelect={() => choose(c)} />
            </span>
          ))}
        </div>
      </div>
    );
  const rest = round.text.slice(round.start.length);
  return (
    <div class="game-dura-dolce">
      {/* The picture only after the answer: before, it would let her answer by ear. */}
      {won ? (
        <div class="pic dd-pic" role="img" aria-label={round.text}>
          {picture(round.emoji)}
        </div>
      ) : (
        <div class="pic dd-pic" aria-hidden="true" />
      )}
      <p class="dd-word">
        <span class="p-sr">{round.text}</span>
        <span aria-hidden="true">
          <span class="dd-start">{colored(round.start)}</span>
          {colored(rest)}
        </span>
      </p>
      <p class="game-question">{t('games.dura-dolce.questionRead')}</p>
      <div class="game-options dd-answers">
        {(round.answers ?? []).map((c, i) => (
          <span
            key={c}
            data-choice={c}
            class={`dd-answer${saying === i ? ' lit' : ''}${shaking === c ? ' shake' : ''}`}
          >
            <Option
              emoji={ANSWER_ICONS[c]}
              label={t(c === 'dura' ? 'games.dura-dolce.dura' : 'games.dura-dolce.dolce')}
              onSelect={() => choose(c)}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
