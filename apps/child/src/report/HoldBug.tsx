/**
 * The 🐞 on the game screen (S23b): a parent holds it for 3 seconds to report a problem with
 * the round on screen. A tap does nothing, so she can't open it by accident. Keyboard: hold
 * Enter or Space. In test mode (`tap`) a parent is the one playing: it is in full colour and
 * one tap opens it.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { tp } from '../i18n';

export const BUG_HOLD_MS = 3000;

export function HoldBug(props: { onHeld: () => void; holdMs?: number; tap?: boolean }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    if (timer.current !== undefined) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setHolding(false);
      props.onHeld();
    }, props.holdMs ?? BUG_HOLD_MS);
  };
  const stop = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };

  if (props.tap) {
    return (
      <button
        type="button"
        class="p-tap icon-btn bug-btn tap"
        aria-label={tp('report.tapLabel')}
        lang="en"
        data-report-bug
        onClick={props.onHeld}
      >
        <span aria-hidden="true">🐞</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      class={`p-tap icon-btn bug-btn${holding ? ' holding' : ''}`}
      aria-label={tp('report.holdLabel')}
      lang="en"
      data-report-bug
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') stop();
      }}
    >
      <span aria-hidden="true">🐞</span>
    </button>
  );
}
