/** This device: storage persistence, stored answers, missing clips and the app version. */
import { TapButton } from '@parole/ui';
import { useState } from 'preact/hooks';
import type { MissingClip } from '../data';
import { tp } from '../i18n';

export interface DeviceCardProps {
  persisted: boolean | null | undefined;
  attempts: number;
  missing: readonly MissingClip[];
  /** Clips ready offline, from the audio cache itself (S19b); pictograms apart (S22c). */
  audio?: { ready: number; total: number; pictures?: { ready: number; total: number } } | null;
  version: string;
  /** Plays one clip; resolves undefined if it played, else why not (S19b). */
  onTestSound?: () => Promise<string | undefined>;
}

function storageText(persisted: boolean | null | undefined): string {
  if (persisted === true) return tp('device.storage.yes');
  if (persisted === false) return tp('device.storage.no');
  if (persisted === null) return tp('device.storage.unsupported');
  return tp('device.storage.unknown');
}

export function DeviceCard({
  persisted,
  attempts,
  missing,
  audio,
  version,
  onTestSound,
}: DeviceCardProps) {
  const [test, setTest] = useState<string | undefined>();
  const runTest = async () => {
    if (!onTestSound) return;
    setTest(tp('device.testRunning'));
    const why = await onTestSound();
    setTest(why ? tp('device.testFailed', { why }) : tp('device.testOk'));
  };
  return (
    <section class="card" aria-labelledby="p-device">
      <h2 id="p-device">{tp('device.title')}</h2>
      <p>
        {tp('device.storage', { value: storageText(persisted) })}
        <br />
        {tp('device.attempts', { n: attempts })}
        {audio ? (
          <>
            <br />
            <strong>
              {tp(audio.ready >= audio.total ? 'device.audioReady' : 'device.audioNotReady', {
                ready: audio.ready,
                total: audio.total,
              })}
            </strong>
            {audio.pictures && audio.pictures.total > 0 ? (
              <>
                <br />
                <strong>
                  {tp(
                    audio.pictures.ready >= audio.pictures.total
                      ? 'device.picturesReady'
                      : 'device.picturesNotReady',
                    { ready: audio.pictures.ready, total: audio.pictures.total },
                  )}
                </strong>
              </>
            ) : null}
          </>
        ) : null}
      </p>
      {onTestSound ? (
        <p>
          <TapButton onClick={() => void runTest()}>
            <span aria-hidden="true">🔊</span> {tp('device.test')}
          </TapButton>{' '}
          <span role="status">{test ?? ''}</span>
        </p>
      ) : null}
      {missing.length > 0 ? (
        <>
          <p>{tp('device.missing')}</p>
          <ul class="missing">
            {missing.slice(0, 10).map((m) => (
              <li key={m.clipId}>
                <code>{tp('device.missingRow', { clip: m.clipId, n: m.count })}</code>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p class="note">{tp('device.missingNone')}</p>
      )}
      <p class="note">{tp('device.version', { v: version })}</p>
    </section>
  );
}
