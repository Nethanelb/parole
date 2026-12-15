/**
 * For parents trying the games themselves: test mode (nothing is saved) and clearing the
 * practice history. Clearing asks twice, in the page (no browser dialog).
 */
import { useState } from 'preact/hooks';
import { tp } from '../i18n';

export interface TestingCardProps {
  testMode: boolean;
  attempts: number;
  onTestMode: (on: boolean) => void;
  onClear: () => Promise<void>;
}

export function TestingCard({ testMode, attempts, onTestMode, onClear }: TestingCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [cleared, setCleared] = useState(false);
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
      {confirming ? (
        <div class="chips">
          <p>{tp('testing.confirm', { n: attempts })}</p>
          <button
            type="button"
            class="chip danger"
            onClick={async () => {
              await onClear();
              setConfirming(false);
              setCleared(true);
            }}
          >
            {tp('testing.clearYes')}
          </button>
          <button type="button" class="chip" onClick={() => setConfirming(false)}>
            {tp('testing.clearNo')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          class="chip"
          disabled={attempts === 0}
          onClick={() => {
            setCleared(false);
            setConfirming(true);
          }}
        >
          {tp('testing.clear')}
        </button>
      )}
      <p class="note" aria-live="polite">
        {cleared ? tp('testing.cleared') : ''}
      </p>
    </section>
  );
}
