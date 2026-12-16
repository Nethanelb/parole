/**
 * First-run download: puts every clip file of the manifest into the `parole-audio-v1` cache
 * (the same cache the service worker serves clips from), so games work in airplane mode.
 */
import type { AudioManifest } from '@parole/content';
import { settingsRepo } from '../data';
import { clipUrl, loadManifest, type Recording } from './manifest';

export const AUDIO_CACHE = 'parole-audio-v1';
export const BATCH_SIZE = 20;

export interface PreloadDeps {
  manifest: AudioManifest;
  caches: CacheStorage;
  /** What was last fully cached, if anything: the manifest version and the fingerprint of its URLs. */
  done: { version: number; urls?: string } | undefined;
  markDone: (version: number, urls: string) => Promise<void>;
  onProgress?: (fraction: number) => void;
  url?: (rec: Recording) => string;
}

export type PreloadResult = 'already' | 'done' | 'incomplete';

/** Downloads the clip files that aren't cached yet, in batches; 'incomplete' if any failed. */
export async function preloadClips(deps: PreloadDeps): Promise<PreloadResult> {
  const { manifest } = deps;
  const url = deps.url ?? clipUrl;
  // Every recording (alt voices too), each file once.
  const files = Object.values(manifest.clips).flatMap((c) => [c, ...(c.variants ?? [])]);
  // URLs carry the file's hash (`clipUrl`), so a remade clip is a new URL and gets downloaded.
  const urls = [...new Set(files.map((c) => url(c)))];
  // The version alone is not enough: when URLs changed shape at the same version (#29 added
  // `?v=hash`), phones skipped the download and had no sound offline (2026-12-16).
  const key = fingerprint(urls);
  if (deps.done?.version === manifest.version && deps.done.urls === key) return 'already';
  const cache = await deps.caches.open(AUDIO_CACHE);
  await pruneStale(cache, new Set(urls));
  const todo: string[] = [];
  for (const u of urls) if (!(await cache.match(u))) todo.push(u);

  let failed = 0;
  let finished = 0;
  deps.onProgress?.(todo.length === 0 ? 1 : 0);
  for (let i = 0; i < todo.length; i += BATCH_SIZE) {
    const batch = todo.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map((u) => cache.add(u)));
    failed += results.filter((r) => r.status === 'rejected').length;
    finished += batch.length;
    deps.onProgress?.(finished / todo.length);
  }
  if (failed > 0) return 'incomplete';
  await deps.markDone(manifest.version, key);
  return 'done';
}

/** A short, stable fingerprint of a URL list (FNV-1a, order-independent). */
export function fingerprint(urls: readonly string[]): string {
  let h = 0x811c9dc5;
  for (const ch of [...urls].sort().join('\n')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${urls.length}-${h.toString(16)}`;
}

/**
 * Removes cached clips this manifest no longer uses: old takes of remade clips (and clips cached
 * before URLs carried a hash), so the device can never play them again. Only `/clips/` entries:
 * packs share this cache. Audio only, so no unsynced data is ever touched.
 */
export async function pruneStale(cache: Cache, keep: ReadonlySet<string>): Promise<number> {
  // Compare path + query, both URL-encoded the same way (file names can have accents: "papà").
  const pathOf = (u: string) => {
    const url = new URL(u, 'http://local/');
    return url.pathname + url.search;
  };
  const wanted = new Set([...keep].map(pathOf));
  let removed = 0;
  for (const req of await cache.keys()) {
    const path = pathOf(req.url);
    if (!path.includes('/clips/')) continue;
    if (wanted.has(path)) continue;
    if (await cache.delete(req)) removed += 1;
  }
  return removed;
}

type Listener = (fraction: number | null) => void;
const listeners = new Set<Listener>();
/** null when no download is running. */
let progress: number | null = null;

function emit(value: number | null): void {
  progress = value;
  for (const l of listeners) l(value);
}

/** Download progress for the UI (0..1), or null when idle. */
export function subscribePreload(listener: Listener): () => void {
  listeners.add(listener);
  listener(progress);
  return () => listeners.delete(listener);
}

/** Starts the download when online and not done yet; never throws (play must never be blocked). */
export async function startPreload(): Promise<PreloadResult | 'offline' | 'unavailable'> {
  if (typeof caches === 'undefined') return 'unavailable';
  if (!navigator.onLine) return 'offline';
  try {
    const manifest = await loadManifest();
    if (!manifest) return 'unavailable';
    const result = await preloadClips({
      manifest,
      caches,
      done: await settingsRepo.get('audioPreloaded'),
      markDone: (version, urls) =>
        settingsRepo.set('audioPreloaded', { version, urls, ts: Date.now() }),
      onProgress: emit,
    });
    return result;
  } catch (error) {
    console.warn('[parole] audio download failed', error);
    return 'incomplete';
  } finally {
    emit(null);
  }
}
