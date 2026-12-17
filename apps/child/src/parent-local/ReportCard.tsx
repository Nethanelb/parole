/**
 * "🐞 Report a problem" (S19c): a parent points at one of her recent rounds (or none), says
 * what went wrong (typed or dictated with the keyboard's mic), and saves. Reports wait on the
 * phone; Send opens a sealed GitHub issue, Copy puts the sealed text on the clipboard.
 */
import { TapButton } from '@parole/ui';
import { useState } from 'preact/hooks';
import type { ReportRow } from '../data';
import { tp } from '../i18n';

export interface RoundChoice {
  id: string;
  label: string;
}

export interface ReportCardProps {
  /** Her recent rounds, newest first. */
  rounds: readonly RoundChoice[];
  /** Saved reports, newest first. */
  reports: readonly ReportRow[];
  online: boolean;
  onSave: (note: string, roundId: string | undefined) => Promise<void>;
  onWeek: () => Promise<void>;
  onSend: (row: ReportRow) => Promise<void>;
  /** Resolves false if the clipboard refused. */
  onCopy: (row: ReportRow) => Promise<boolean>;
  onRemove: (id: number) => Promise<void>;
}

const when = (ts: number) =>
  new Date(ts).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export function ReportCard(props: ReportCardProps) {
  const [roundId, setRoundId] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (job: () => Promise<string | undefined>) => {
    setBusy(true);
    try {
      const message = await job();
      if (message !== undefined) setStatus(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section class="card" aria-labelledby="p-report">
      <h2 id="p-report">{tp('report.title')}</h2>
      <p class="note">{tp('report.help')}</p>
      <form
        class="notebook-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await props.onSave(note, roundId || undefined);
            setNote('');
            setRoundId('');
            return tp('report.saved');
          });
        }}
      >
        <label for="rp-round">{tp('report.round')}</label>
        <select
          id="rp-round"
          class="field"
          value={roundId}
          onChange={(e) => setRoundId((e.target as HTMLSelectElement).value)}
        >
          <option value="">{tp('report.roundNone')}</option>
          {props.rounds.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
        <label for="rp-note">{tp('report.note')}</label>
        <textarea
          id="rp-note"
          class="field"
          rows={4}
          value={note}
          onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)}
        />
        <TapButton type="submit" disabled={busy || note.trim() === ''}>
          {tp('report.save')}
        </TapButton>
      </form>
      <p>
        <TapButton
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await props.onWeek();
              return tp('report.weekSaved');
            })
          }
        >
          {tp('report.week')}
        </TapButton>
      </p>
      <p class="note" role="status">
        {status}
      </p>

      <h3>{tp('report.queue', { n: props.reports.length })}</h3>
      {!props.online ? <p class="note">{tp('report.offline')}</p> : null}
      {props.reports.length === 0 ? (
        <p class="note">{tp('report.queueNone')}</p>
      ) : (
        <ul class="nb-list reports">
          {props.reports.map((r) => (
            <li key={r.id}>
              <span>
                {when(r.ts)} · {r.summary}
                {r.sentTs ? ` (${tp('report.sentOn', { date: when(r.sentTs) })} ✓)` : ''}
              </span>
              <span class="chips">
                <button
                  type="button"
                  class="chip"
                  disabled={busy || !props.online}
                  onClick={() =>
                    void run(async () => {
                      await props.onSend(r);
                      return undefined;
                    })
                  }
                >
                  {tp('report.send')}
                </button>
                <button
                  type="button"
                  class="chip"
                  disabled={busy}
                  onClick={() =>
                    void run(async () =>
                      (await props.onCopy(r)) ? tp('report.copied') : tp('report.copyFailed'),
                    )
                  }
                >
                  {tp('report.copy')}
                </button>
                <button
                  type="button"
                  class="chip"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      if (r.id !== undefined) await props.onRemove(r.id);
                      return undefined;
                    })
                  }
                >
                  {tp('report.remove')}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p class="note">{tp('report.privacy')}</p>
    </section>
  );
}
