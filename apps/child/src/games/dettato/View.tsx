import { ColoredWord, Slots, TapButton, Tiles } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import type { GameViewProps } from '../types';
import { type DettatoRound, spell } from './round';

/** How long the wrong spelling stays on screen before the slots empty. */
export const RESET_MS = 1000;

export function DettatoView({ round, onAnswer }: GameViewProps<DettatoRound>) {
  const [picks, setPicks] = useState<string[]>([]);
  const [shaking, setShaking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const byId = new Map(round.tiles.map((tile) => [tile.id, tile.letter]));
  const letterOf = (id: string) => byId.get(id) ?? '';
  const full = picks.length >= round.size;

  const pickTile = (id: string) => {
    if (shaking || full || picks.includes(id)) return;
    const next = [...picks, id];
    setPicks(next);
    if (next.length < round.size) return;
    // All slots full: the runner plays the word (right) or the slow word (wrong).
    if (onAnswer(spell(next.map(letterOf))) === 'retry') {
      setShaking(true);
      timer.current = setTimeout(() => {
        setShaking(false);
        setPicks([]);
      }, RESET_MS);
    }
  };

  const undo = () => {
    if (shaking) return;
    setPicks((p) => p.slice(0, -1));
  };

  const colored = (letter: string) => (
    <ColoredWord text={letter} lang="it" isVowel={italianVowel} />
  );
  return (
    <div class="game-dettato">
      <div class="pic" aria-hidden="true">
        {picture(round.emoji)}
      </div>
      <p class="game-question">{t('games.dettato.question')}</p>
      <Slots
        label={t('games.dettato.slots')}
        emptyLabel={t('games.dettato.empty')}
        shake={shaking}
        filled={Array.from({ length: round.size }, (_, i) => {
          const id = picks[i];
          return id === undefined ? undefined : colored(letterOf(id));
        })}
        filledLabels={Array.from({ length: round.size }, (_, i) => {
          const id = picks[i];
          return id === undefined ? undefined : letterOf(id);
        })}
      />
      <Tiles
        label={t('games.dettato.tiles')}
        onPick={pickTile}
        tiles={round.tiles.map((tile) => ({
          id: tile.id,
          content: colored(tile.letter),
          label: tile.letter,
          used: picks.includes(tile.id),
        }))}
      />
      <div class="game-tools">
        <TapButton
          class="icon-btn undo"
          aria-label={t('games.dettato.undo')}
          disabled={picks.length === 0 || shaking || full}
          onClick={undo}
        >
          <span aria-hidden="true">⌫</span>
        </TapButton>
      </div>
    </div>
  );
}
