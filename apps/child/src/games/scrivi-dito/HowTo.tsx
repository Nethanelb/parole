/**
 * How Scrivi col dito works (S26): nothing to read. "a … ape" is said, a 👆 traces the A stroke
 * by stroke along the green dots, its sound is said again, then ▶️ glows: her turn.
 */
import { createRng } from '@parole/core';
import { TapButton, Trace } from '@parole/ui';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { playRef, sequenceOf } from '../demo/play';
import { picture } from '../picture';
import type { HowToProps } from '../types';
import { buildRound, itemsFor } from './round';

/** The demo letter: the first vowel, which every class has. */
export const DEMO_LETTER = 'a';
/** The demo's time per stroke. */
export const DEMO_STROKE_MS = 1400;

export function ScriviHowTo({ pack, playClip, onDone }: HowToProps) {
  const round = useMemo(() => {
    const item = itemsFor(pack).find((i) => i.letter === DEMO_LETTER) ?? itemsFor(pack)[0];
    return item ? buildRound(item, { pack, rng: createRng(2219), level: 1 }) : undefined;
  }, [pack]);
  const [run, setRun] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [ready, setReady] = useState(false);
  const token = useRef(0);
  const seq = useMemo(() => sequenceOf(playClip), [playClip]);
  const play = (ref: Parameters<typeof playRef>[0], mine: number) =>
    playRef(ref, { playClip, playSequence: seq, cancelled: () => token.current !== mine });

  useEffect(() => {
    if (!round) return;
    const mine = ++token.current;
    setReady(false);
    setDrawing(false);
    void (async () => {
      await play(round.clipIds.prompt, mine);
      if (token.current === mine) setDrawing(true);
    })();
    return () => {
      token.current += 1;
    };
  }, [run, round]);

  useEffect(() => {
    if (!round) onDone();
  }, [round]);
  if (!round) return null;

  const traced = () => {
    const mine = token.current;
    void (async () => {
      for (const ref of round.winClipIds ?? []) await play(ref, mine);
      if (token.current === mine) setReady(true);
    })();
  };

  return (
    <div class="howto game-scrivi" data-howto="scrivi-dito">
      <p class="game-question">
        <span aria-hidden="true">👀 </span>
        {t('howto.title')}
      </p>
      {round.emoji ? (
        <div class="pic pic-small" aria-hidden="true">
          {picture(round.emoji)}
        </div>
      ) : null}
      <Trace
        key={run}
        strokes={round.strokes}
        tone={round.tone}
        label={t('games.scrivi-dito.pad', { letter: round.shown })}
        skipLabel={t('games.scrivi-dito.skip')}
        // The hand draws once the letter has been said.
        onDone={drawing ? traced : () => {}}
        demo={drawing}
        demoStrokeMs={DEMO_STROKE_MS}
      />
      <div class="row howto-row">
        <TapButton
          class="icon-btn"
          aria-label={t('howto.again')}
          onClick={() => setRun((n) => n + 1)}
        >
          <span aria-hidden="true">🔁</span>
        </TapButton>
        {ready ? (
          <TapButton
            variant="primary"
            class="howto-start"
            data-howto-go
            aria-label={t('howto.go')}
            onClick={onDone}
          >
            <span aria-hidden="true">▶️</span>
          </TapButton>
        ) : null}
      </div>
    </div>
  );
}
