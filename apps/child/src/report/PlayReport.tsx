/**
 * The report form over a paused game (S23b), for a parent: English, like the parent area. It
 * is about the round on screen; saving sends it to the inbox when the phone is online.
 */
import { TapButton } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { tp } from '../i18n';

export interface PlayReportProps {
  game: string;
  item: string;
  onSave: (note: string) => Promise<void>;
  onClose: () => void;
}

export function PlayReport(props: PlayReportProps) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);

  return (
    <div
      class="hold play-report"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pr-title"
      lang="en"
    >
      <h2 id="pr-title" class="hold-title">
        {tp('report.playTitle')}
      </h2>
      {saved ? (
        <>
          <p role="status">{tp('report.playSaved')}</p>
          <TapButton variant="primary" onClick={props.onClose}>
            {tp('report.playClose')}
          </TapButton>
        </>
      ) : (
        <form
          class="notebook-form"
          onSubmit={(e) => {
            e.preventDefault();
            setBusy(true);
            props
              .onSave(note)
              .then(() => setSaved(true))
              .catch((error: unknown) => console.warn('[parole] could not save the report', error))
              .finally(() => setBusy(false));
          }}
        >
          <label for="pr-note">
            {tp('report.playAbout', { game: props.game, item: props.item })}
          </label>
          <textarea
            id="pr-note"
            ref={field}
            class="field"
            rows={4}
            value={note}
            onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)}
          />
          <div class="row">
            <TapButton variant="primary" type="submit" disabled={busy || note.trim() === ''}>
              {tp('report.playSave')}
            </TapButton>
            <TapButton type="button" onClick={props.onClose}>
              {tp('report.playCancel')}
            </TapButton>
          </div>
        </form>
      )}
    </div>
  );
}
