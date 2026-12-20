/**
 * "🐞 Report a problem" (S19c): a parent points at one of her recent rounds (or none), says
 * what went wrong (typed or dictated with the keyboard's mic), and saves. Since S23b a saved
 * report goes to the parents' inbox by itself once the phone is online; "Send now" retries at
 * once, Copy puts the sealed text on the clipboard. Each row says whether it arrived.
 */
import { TapButton } from '@parole/ui';
import { useState } from 'preact/hooks';
import type { ReportRow } from '../data';
import { tp } from '../i18n';
import type { UploadResult } from '../report/upload';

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
  /** The inbox exists (S23b); before that, reports wait and Copy is the only way out. */
  serverReady: boolean;
  onSave: (note: string, roundId: string | undefined) => Promise<void>;
  onWeek: () => Promise<void>;
  /** Sends every waiting report now. */
  onSendNow: () => Promise<UploadResult>;
  /** Resolves false if the clipboard refused. */
  onCopy: (row: ReportRow) => Promise<boolean>;
  onRemove: (id: number) => Promise<void>;
}

function sendMessage(r: UploadResult): string {
  if (r.status === 'sent') return tp('report.sentNow', { n: r.sent });
  if (r.status === 'offline') return tp('report.offline');
  if (r.status === 'no-server') return tp('report.noServer');
  return tp('report.sendFailed', { error: r.error });
}

function rowState(r: ReportRow, serverReady: boolean): string {
  if (r.uploadedTs) return ` (${tp('report.sentOn', { date: when(r.uploadedTs) })} ✓)`;
  if (serverReady) return ` (${tp('report.waiting')})`;
  return r.sentTs ? ` (${tp('report.copiedOn', { date: when(r.sentTs) })})` : '';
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
                {rowState(r, props.serverReady)}
              </span>
              <span class="chips">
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
      {props.serverReady && props.reports.some((r) => !r.uploadedTs) ? (
        <p>
          <TapButton
            disabled={busy || !props.online}
            onClick={() => void run(async () => sendMessage(await props.onSendNow()))}
          >
            {tp('report.send')}
          </TapButton>
        </p>
      ) : null}
      <p class="note">{tp(props.serverReady ? 'report.privacy' : 'report.privacyNoServer')}</p>
    </section>
  );
}
