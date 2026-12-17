/**
 * The calm-breathing corner: a circle grows while she breathes in (4 s) and shrinks while she
 * breathes out (6 s), 3 times, then a kind word. It is a guide, not a timer: nothing is scored.
 */
import { clip } from '@parole/core';
import { TapButton } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { player } from '../audio';
import type { PlayClip } from '../games/types';
import { type MessageKey, t } from '../i18n';
import { logEvent } from '../log';

export interface CalmProps {
  onClose: () => void;
  /** Label of the button shown at the end, e.g. "Torniamo a giocare". */
  doneKey?: MessageKey;
  playClip?: PlayClip;
  inMs?: number;
  outMs?: number;
  cycles?: number;
}

type Phase = 'in' | 'out' | 'done';

const playDefault: PlayClip = (id) => player.play(id);

export function Calm({
  onClose,
  doneKey = 'calm.back',
  playClip = playDefault,
  inMs = 4000,
  outMs = 6000,
  cycles = 3,
}: CalmProps) {
  const [phase, setPhase] = useState<Phase>('in');
  // A ref, so a new playClip function from the parent doesn't restart the breathing.
  const play = useRef(playClip);
  play.current = playClip;

  useEffect(() => logEvent('calm'), []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let n = 0;
    const breatheIn = () => {
      if (n >= cycles) {
        setPhase('done');
        void play.current(clip.ui('bravissima-calma'));
        return;
      }
      setPhase('in');
      void play.current(clip.ui('inspira'));
      timer = setTimeout(breatheOut, inMs);
    };
    const breatheOut = () => {
      setPhase('out');
      void play.current(clip.ui('espira'));
      timer = setTimeout(() => {
        n += 1;
        breatheIn();
      }, outMs);
    };
    breatheIn();
    return () => clearTimeout(timer);
  }, [inMs, outMs, cycles]);

  const text: MessageKey = phase === 'in' ? 'calm.in' : phase === 'out' ? 'calm.out' : 'calm.done';
  const duration = phase === 'in' ? inMs : outMs;
  return (
    <div class="calm" role="dialog" aria-modal="true" aria-labelledby="calm-title">
      <h2 id="calm-title" class="p-sr">
        {t('calm.title')}
      </h2>
      <div
        class={`calm-circle calm-circle--${phase}`}
        style={{ transitionDuration: `${duration}ms` }}
        aria-hidden="true"
      />
      <p class="calm-text" aria-live="polite">
        {t(text)}
      </p>
      {phase === 'done' ? (
        <TapButton variant="primary" onClick={onClose}>
          {t(doneKey)}
        </TapButton>
      ) : null}
      <button type="button" class="link" onClick={onClose}>
        {t('calm.exit')}
      </button>
    </div>
  );
}
