/**
 * Leggo e capisco: no picture. `domanda`: the sentence, the question, 3 written answers (the
 * answer is underlined in the sentence after the win). `senso`: two sentences to pick from.
 * `scrivi`: slots for the words and the shuffled word tiles.
 */
import { ColoredWord, Slots, TapButton, Tiles } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import { builtAnswer, type LeggoRound } from './round';

/** How long a wrong order stays on screen before the slots empty (as Costruisci la parola). */
export const RESET_MS = 1000;

const colored = (text: string) => <ColoredWord text={text} lang="it" isVowel={italianVowel} />;

/** A sentence, every other word in another colour; words `boxed[0]…boxed[1]` underlined. */
function Sentence({ words, boxed }: { words: readonly string[]; boxed?: [number, number] }) {
  return (
    <p class="sentence" lang="it">
      {words.map((w, i) => (
        // Words are positions in the sentence, so the index is part of the key.
        <span key={`${i}-${w}`} class={i % 2 ? 'sentence-w2' : 'sentence-w1'}>
          {boxed && i >= boxed[0] && i <= boxed[1] ? <span class="lc-answer">{w}</span> : w}
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

function Choices({ round, onAnswer }: GameViewProps<LeggoRound>) {
  const [shaking, shake] = useShake();
  const [won, setWon] = useState(false);
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
    else setWon(true);
  };
  const senso = round.kind === 'senso';
  return (
    <>
      {senso ? null : <Sentence words={round.words} boxed={won ? round.answerAt : undefined} />}
      <p class="game-question" lang="it">
        {senso ? t('games.leggo-capisco.question-senso') : round.question}
      </p>
      <div class={senso ? 'lc-sentences' : 'lc-answers'}>
        {round.choices.map((c) => (
          <span key={c.id} data-choice={c.id} class={shaking === c.id ? 'shake' : undefined}>
            <TapButton class="lc-choice" aria-label={c.text} onClick={() => choose(c.id)}>
              <span aria-hidden="true">
                {c.words ? <Sentence words={c.words} /> : colored(c.text)}
              </span>
            </TapButton>
          </span>
        ))}
      </div>
    </>
  );
}

function Build({ round, onAnswer }: GameViewProps<LeggoRound>) {
  const [picks, setPicks] = useState<string[]>([]);
  const [shaking, setShaking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const byId = new Map(round.tiles.map((tile) => [tile.id, tile]));
  const textOf = (id: string) => byId.get(id)?.text ?? '';
  const size = round.tiles.length;
  const full = picks.length >= size;

  const pickTile = (id: string) => {
    if (shaking || picks.includes(id) || full) return;
    const next = [...picks, id];
    setPicks(next);
    if (next.length < size) return;
    if (onAnswer(builtAnswer(next.map(textOf))) === 'retry') {
      setShaking(true);
      timer.current = setTimeout(() => {
        setShaking(false);
        setPicks([]);
      }, RESET_MS);
    }
  };
  const undo = () => {
    if (!shaking) setPicks((p) => p.slice(0, -1));
  };

  return (
    <>
      <p class="game-question">{t('games.leggo-capisco.question-scrivi')}</p>
      <Slots
        label={t('games.leggo-capisco.slots')}
        emptyLabel={t('games.leggo-capisco.empty')}
        shake={shaking}
        filled={Array.from({ length: size }, (_, i) => {
          const id = picks[i];
          return id === undefined ? undefined : colored(textOf(id));
        })}
        filledLabels={Array.from({ length: size }, (_, i) => {
          const id = picks[i];
          return id === undefined ? undefined : textOf(id);
        })}
      />
      <Tiles
        label={t('games.leggo-capisco.tiles')}
        onPick={pickTile}
        tiles={round.tiles.map((tile) => ({
          id: tile.id,
          content: colored(tile.text),
          label: tile.text,
          used: picks.includes(tile.id),
        }))}
      />
      <div class="game-tools">
        <TapButton
          class="icon-btn undo"
          aria-label={t('games.leggo-capisco.undo')}
          disabled={picks.length === 0 || shaking || full}
          onClick={undo}
        >
          <span aria-hidden="true">⌫</span>
        </TapButton>
      </div>
    </>
  );
}

export function LeggoCapiscoView(props: GameViewProps<LeggoRound>) {
  return (
    <div class={`game-leggo-capisco lc-${props.round.kind}`}>
      {props.round.kind === 'scrivi' ? <Build {...props} /> : <Choices {...props} />}
    </div>
  );
}
