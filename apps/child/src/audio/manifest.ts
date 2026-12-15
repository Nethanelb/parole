/** Loads the audio manifest the build copied to `audio/manifest.json` (precached by the service worker). */
import { type AudioManifest, audioManifestSchema } from '@parole/content';

/** The audio folder of the deployed app, e.g. `/parole/audio/`. */
export const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/`;

/** The URL of a manifest file path such as `clips/_silence.mp3`. */
export function clipUrl(file: string, base = AUDIO_BASE): string {
  return `${base}${file}`;
}

let cached: Promise<AudioManifest | null> | undefined;

/** The manifest, or null if it can't be loaded (then every clip counts as missing). */
export function loadManifest(fetcher: typeof fetch = fetch): Promise<AudioManifest | null> {
  cached ??= fetcher(`${AUDIO_BASE}manifest.json`)
    .then(async (res) => (res.ok ? audioManifestSchema.parse(await res.json()) : null))
    .catch((error: unknown) => {
      console.warn('[parole] audio manifest unavailable', error);
      cached = undefined; // try again next time
      return null;
    });
  return cached;
}
