/**
 * For parents trying the games themselves: test mode (nothing is saved) and clearing the
 * practice history. Clearing asks what to clear (the last hour, today or everything), then
 * asks again, in the page (no browser dialog); the last clear can be undone (S19b).
 */
import { useState } from 'preact/hooks';
import type { LastClear } from '../data';
import { tp } from '../i18n';

export type ClearScope = 'hour' | 'today' | 'all';
const SCOPES: readonly ClearScope[] = ['hour', 'today', 'all'];

export interface TestingCardProps {
  testMode: boolean;
  /** How many stored answers each scope would delete. */
  counts: Record<ClearScope, number>;
  /** The clear that can be undone, if any. */
  lastClear: LastClear | undefined;
  onTestMode: (on: boolean) => void;
  /** Resolves with how many answers were deleted. */
  onClear: (scope: ClearScope) => Promise<number>;
  /** Resolves with how many answers came back. */
  onUndo: () => Promise<number>;
}

type Step = { at: 'idle' } | { at: 'choose' } | { at: 'confirm'; scope: ClearScope };

export function TestingCard({
  testMode,
  counts,
  lastClear,
  onTestMode,
  onClear,
  onUndo,
}: TestingCardProps) {
  const [step, setStep] = useState<Step>({ at: 'idle' });
  const [status, setStatus] = useState('');
  const cancel = (
    <button type="button" class="chip" onClick={() => setStep({ at: 'idle' })}>
      {tp('testing.clearNo')}
    </button>
  );
  return (
    <section class="card" aria-labelledby="p-testing">
      <h2 id="p-testing">{tp('testing.title')}</h2>
      <button
        type="button"
        class="chip"
        aria-pressed={testMode}
        onClick={() => onTestMode(!testMode)}
      >
        {testMode ? tp('testing.on') : tp('testing.off')}
      </button>
      <p class="note">{tp('testing.help')}</p>
      {step.at === 'idle' && (
        <button
          type="button"
          class="chip"
          disabled={counts.all === 0}
          onClick={() => {
            setStatus('');
            setStep({ at: 'choose' });
          }}
        >
          {tp('testing.clear')}
        </button>
      )}
      {step.at === 'choose' && (
        <fieldset class="presets">
          <legend>{tp('testing.choose')}</legend>
          {SCOPES.map((scope) => (
            <button
              key={scope}
              type="button"
              class="chip"
              disabled={counts[scope] === 0}
              onClick={() => setStep({ at: 'confirm', scope })}
            >
              {tp(`testing.scope.${scope}`, { n: counts[scope] })}
            </button>
          ))}
          {cancel}
        </fieldset>
      )}
      {step.at === 'confirm' && (
        <div class="chips">
          <p>
            {tp(step.scope === 'all' ? 'testing.confirmAll' : 'testing.confirmSome', {
              n: counts[step.scope],
            })}
          </p>
          <button
            type="button"
            class="chip danger"
            onClick={async () => {
              const n = await onClear(step.scope);
              setStep({ at: 'idle' });
              setStatus(tp('testing.cleared', { n }));
            }}
          >
            {tp('testing.clearYes')}
          </button>
          {cancel}
        </div>
      )}
      {lastClear && step.at === 'idle' && (
        <button
          type="button"
          class="chip"
          onClick={async () => {
            const n = await onUndo();
            setStatus(tp('testing.undone', { n }));
          }}
        >
          {tp('testing.undo', {
            n: lastClear.count,
            when: new Date(lastClear.ts).toLocaleString('en-GB', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            }),
          })}
        </button>
      )}
      <p class="note" aria-live="polite">
        {status}
      </p>
    </section>
  );
}
