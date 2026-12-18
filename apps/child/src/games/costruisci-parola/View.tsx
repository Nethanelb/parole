import { ColoredWord, Slots, TapButton, Tiles } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import type { GameViewProps } from '../types';
import { type CostruisciRound, joinSyllables } from './round';

/** How long the wrong order stays on screen before the slots empty. */
export const RESET_MS = 1000;

export function CostruisciView({ round, onAnswer, playClip }: GameViewProps<CostruisciRound>) {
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
    const clipId = round.tileClipIds[id];
    if (next.length < size) {
      if (clipId) void playClip(clipId);
      return;
    }
    // The last tile: the runner plays the word (right) or the slow word (wrong).
    if (onAnswer(joinSyllables(next.map(textOf))) === 'retry') {
      setShaking(true);
      timer.current = setTimeout(() => {
        setShaking(false);
        setPicks([]);
      }, RESET_MS);
    }
  };

  // A syllable put in the wrong place can be taken back out (S19b), as in Dettato.
  const undo = () => {
    if (shaking) return;
    setPicks((p) => p.slice(0, -1));
  };

  const colored = (text: string) => <ColoredWord text={text} lang="it" isVowel={italianVowel} />;
  return (
    <div class="game-costruisci">
      <div class="pic" aria-hidden="true">
        {picture(round.emoji)}
      </div>
      <p class="game-question">{t('games.costruisci-parola.question')}</p>
      <Slots
        label={t('games.costruisci-parola.slots')}
        emptyLabel={t('games.costruisci-parola.empty')}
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
        label={t('games.costruisci-parola.tiles')}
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
          aria-label={t('games.costruisci-parola.undo')}
          disabled={picks.length === 0 || shaking || full}
          onClick={undo}
        >
          <span aria-hidden="true">⌫</span>
        </TapButton>
      </div>
    </div>
  );
}
