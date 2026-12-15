import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { subscribePreload } from './preload';

/** A calm progress bar while the clips download on first run; nothing otherwise. */
export function PreloadBar() {
  const [fraction, setFraction] = useState<number | null>(null);
  useEffect(() => subscribePreload(setFraction), []);
  if (fraction === null) return null;
  const pct = Math.round(fraction * 100);
  const label = t('audio.preparing', { pct });
  return (
    <div class="preload" role="status">
      <span>{label}</span>
      <progress max={100} value={pct} aria-label={label} />
    </div>
  );
}
