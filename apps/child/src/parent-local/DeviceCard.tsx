/** This device: storage persistence, stored answers, missing clips and the app version. */
import type { MissingClip } from '../data';
import { tp } from '../i18n';

export interface DeviceCardProps {
  persisted: boolean | null | undefined;
  attempts: number;
  missing: readonly MissingClip[];
  /** Clips ready offline, from the audio cache itself (S19b). */
  audio?: { ready: number; total: number } | null;
  version: string;
}

function storageText(persisted: boolean | null | undefined): string {
  if (persisted === true) return tp('device.storage.yes');
  if (persisted === false) return tp('device.storage.no');
  if (persisted === null) return tp('device.storage.unsupported');
  return tp('device.storage.unknown');
}

export function DeviceCard({ persisted, attempts, missing, audio, version }: DeviceCardProps) {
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
          </>
        ) : null}
      </p>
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
