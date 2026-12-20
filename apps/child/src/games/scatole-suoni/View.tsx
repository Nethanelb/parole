/**
 * Scatole dei suoni: the picture, one box per letter grouped by syllable, and the current box's
 * tiles. A right tile fills its box; a full syllable lights up and is said. A wrong tile shakes
 * and fades for that box (the runner says the word syllable by syllable). No red, no ✗.
 */
import { ColoredWord } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import { type ScatoleRound, spellWith } from './round';

/** How long a full syllable stays lit. */
export const LIT_MS = 900;

export function ScatoleView({ round, onAnswer, playClip }: GameViewProps<ScatoleRound>) {
  const [filled, setFilled] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [lit, setLit] = useState<number | undefined>();
  const [shaking, shake] = useShake();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const letters = round.boxes.map((b) => b.letter);
  const box = round.boxes[filled];
  const done = filled >= round.boxes.length;

  const pick = (id: string, letter: string) => {
    if (!box || done || wrong.includes(id)) return;
    if (letter !== box.letter) {
      if (onAnswer(spellWith(letters, filled, letter)) === 'retry') {
        shake(id);
        setWrong((w) => [...w, id]);
      }
      return;
    }
    const next = filled + 1;
    setFilled(next);
    setWrong([]);
    if (next >= round.boxes.length) {
      onAnswer(round.correctId);
      return;
    }
    // The syllable is full: it lights up and is said (the last one: the runner says the word).
    if (round.boxes[next]?.syllable !== box.syllable) {
      setLit(box.syllable);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setLit(undefined), LIT_MS);
      const id = round.syllableClips[box.syllable];
      if (id) void playClip(id);
    }
  };

  const colored = (text: string) => <ColoredWord text={text} lang="it" isVowel={italianVowel} />;
  return (
    <div class="game-scatole">
      <div class="pic" aria-hidden="true">
        {picture(round.emoji)}
      </div>
      <p class="game-question">{t('games.scatole-suoni.question')}</p>
      <fieldset class="scatole-boxes" aria-label={t('games.scatole-suoni.boxes')}>
        {round.syllables.map((syl, s) => (
          <span key={`${s}-${syl}`} class={`scatole-syllable${lit === s ? ' lit' : ''}`}>
            {round.boxes.map((b, i) =>
              b.syllable === s ? (
                <span
                  // Boxes are positions in the word.
                  key={`${i}-${b.letter}`}
                  class={`scatole-box${i === filled ? ' current' : ''}${i < filled ? ' full' : ''}`}
                  role="img"
                  aria-label={i < filled ? b.letter : t('games.scatole-suoni.empty')}
                >
                  {i < filled ? <span aria-hidden="true">{colored(b.letter)}</span> : null}
                </span>
              ) : null,
            )}
          </span>
        ))}
      </fieldset>
      {box ? (
        <fieldset class="p-tiles scatole-tiles" aria-label={t('games.scatole-suoni.tiles')}>
          {box.tiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              class={`p-tile${shaking === tile.id ? ' shake' : ''}`}
              aria-label={tile.letter}
              disabled={wrong.includes(tile.id)}
              onClick={() => pick(tile.id, tile.letter)}
            >
              <span aria-hidden="true">{colored(tile.letter)}</span>
            </button>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}
