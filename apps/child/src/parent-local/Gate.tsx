/**
 * The parent gate: hold a button for 3 seconds, then answer a sum written in English words.
 * No PIN to forget, and too fiddly for a 6-year-old who can't read English yet.
 */
import { TapButton } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { tp } from '../i18n';
import { type GateSum, HOLD_MS, isRightAnswer, randomSum } from './sum';

const NUMBER_WORDS = tp('gate.numbers').split(',');

export interface GateProps {
  onUnlock: () => void;
  onBack: () => void;
  /** Test seam. */
  holdMs?: number;
  makeSum?: () => GateSum;
}

export function Gate({ onUnlock, onBack, holdMs = HOLD_MS, makeSum = randomSum }: GateProps) {
  const [step, setStep] = useState<'hold' | 'sum'>('hold');
  const [holding, setHolding] = useState(false);
  const [message, setMessage] = useState('');
  const [sum, setSum] = useState(makeSum);
  const [answer, setAnswer] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (step === 'sum') input.current?.focus();
  }, [step]);

  const start = () => {
    if (timer.current !== undefined) return;
    setHolding(true);
    setMessage('');
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setHolding(false);
      setStep('sum');
    }, holdMs);
  };
  const stop = () => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
    setMessage(tp('gate.tooQuick'));
  };

  const submit = (e: Event) => {
    e.preventDefault();
    if (isRightAnswer(sum, answer)) {
      onUnlock();
      return;
    }
    setSum(makeSum());
    setAnswer('');
    setMessage(tp('gate.wrong'));
  };

  return (
    <main class="screen parent" lang="en">
      <header class="top">
        <button type="button" class="link" onClick={onBack}>
          ← {tp('parent.back')}
        </button>
        <h1>{tp('gate.title')}</h1>
      </header>
      <p>{tp('gate.intro')}</p>
      {step === 'hold' ? (
        <button
          type="button"
          class={`big hold${holding ? ' holding' : ''}`}
          style={{ '--hold-ms': `${holdMs}ms` }}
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
          <span class="ic" aria-hidden="true">
            ✋
          </span>
          <span>{holding ? tp('gate.holding') : tp('gate.hold')}</span>
        </button>
      ) : (
        <form class="gate-sum" onSubmit={submit}>
          <label for="gate-answer">
            {tp('gate.question', {
              a: NUMBER_WORDS[sum.a] ?? '',
              b: NUMBER_WORDS[sum.b] ?? '',
            })}
          </label>
          <input
            id="gate-answer"
            ref={input}
            class="field"
            inputMode="numeric"
            autoComplete="off"
            aria-describedby="gate-msg"
            value={answer}
            onInput={(e) => setAnswer((e.target as HTMLInputElement).value)}
          />
          <TapButton type="submit">{tp('gate.check')}</TapButton>
        </form>
      )}
      <p id="gate-msg" class="note" aria-live="polite">
        {message}
      </p>
    </main>
  );
}
