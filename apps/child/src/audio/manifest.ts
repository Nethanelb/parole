/** Loads the audio manifest the build copied to `audio/manifest.json` (precached by the service worker). */
import { type AudioManifest, audioManifestSchema, type ClipVariant } from '@parole/content';

/** The audio folder of the deployed app, e.g. `/parole/audio/`. */
export const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/`;

/** What a clip URL is made from: its file path and its content hash. */
export type Recording = Pick<ClipVariant, 'file' | 'sha256'>;

/**
 * The URL of a recording, e.g. `/parole/audio/clips/it/syllable/pa.mp3?v=5754b14b3659a613`.
 * The `?v=` part is the start of the file's hash, so a clip that is remade at the same path
 * gets a new URL: the caches (preload and the service worker, both keyed by URL) then fetch
 * the new file instead of playing the old one forever (bug found 2026-12-16).
 */
export function clipUrl(rec: Recording, base = AUDIO_BASE): string {
  return `${base}${rec.file}?v=${rec.sha256.slice(0, 16)}`;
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
