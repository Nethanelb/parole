/**
 * First-run download: puts every clip file of the manifest, and every pictogram (S22c), into the
 * `parole-audio-v1` cache (the same cache the service worker serves them from), so games work in
 * airplane mode.
 */
import type { AudioManifest } from '@parole/content';
import { basePack, settingsRepo } from '../data';
import { pictureUrls } from '../pictures';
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
  /** More files to cache with the clips: the pictograms (S22c). */
  extra?: readonly string[];
}

export type PreloadResult = 'already' | 'done' | 'incomplete';

/** Every clip URL of the manifest (alt voices too), each file once. */
export function clipUrls(manifest: AudioManifest, url: (rec: Recording) => string = clipUrl) {
  const files = Object.values(manifest.clips).flatMap((c) => [c, ...(c.variants ?? [])]);
  // URLs carry the file's hash (`clipUrl`), so a remade clip is a new URL and gets downloaded.
  return [...new Set(files.map((c) => url(c)))];
}

/** Path + query, URL-encoded the same way for cache keys and our own URLs ("papà"). */
function pathOf(u: string): string {
  const url = new URL(u, 'http://local/');
  return url.pathname + url.search;
}

/** The clip URLs that are not in the cache right now. */
async function notCached(cache: Cache, urls: readonly string[]): Promise<string[]> {
  const have = new Set((await cache.keys()).map((r) => pathOf(r.url)));
  return urls.filter((u) => !have.has(pathOf(u)));
}

/**
 * Downloads the clip files that aren't cached yet, in batches; 'incomplete' if any failed.
 * Rule (S19b): what to download is read from the cache itself, every time, never from a
 * "done" marker alone. A marker went stale twice (URLs changed at the same version; a phone
 * that kept old code) and the phone was silent offline. One `keys()` call is cheap.
 */
export async function preloadClips(deps: PreloadDeps): Promise<PreloadResult> {
  const { manifest } = deps;
  const urls = [...clipUrls(manifest, deps.url), ...(deps.extra ?? [])];
  const key = fingerprint(urls);
  const cache = await deps.caches.open(AUDIO_CACHE);
  await pruneStale(cache, new Set(urls));
  const todo = await notCached(cache, urls);
  if (todo.length === 0) {
    if (deps.done?.version !== manifest.version || deps.done.urls !== key)
      await deps.markDone(manifest.version, key);
    return 'already';
  }

  let failed = 0;
  let finished = 0;
  deps.onProgress?.(0);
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
 * before URLs carried a hash), so the device can never play them again; and pictograms no word
 * uses any more. Only `/clips/` and `/pictures/` entries: packs share this cache. Audio and
 * pictures only, so no unsynced data is ever touched.
 */
export async function pruneStale(cache: Cache, keep: ReadonlySet<string>): Promise<number> {
  const wanted = new Set([...keep].map(pathOf));
  let removed = 0;
  for (const req of await cache.keys()) {
    const path = pathOf(req.url);
    if (!path.includes('/clips/') && !path.includes('/pictures/')) continue;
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

export interface Readiness {
  ready: number;
  total: number;
  /** Pictograms (S22c), counted apart so the parents see both. */
  pictures: { ready: number; total: number };
}

/** How many clips and pictures are ready offline on this device ("📱 This device"). */
export async function audioReadiness(): Promise<Readiness | null> {
  if (typeof caches === 'undefined') return null;
  const manifest = await loadManifest();
  if (!manifest) return null;
  const cache = await caches.open(AUDIO_CACHE);
  const urls = clipUrls(manifest);
  const missing = await notCached(cache, urls);
  const pics = pictureUrls(basePack().words);
  const picsMissing = await notCached(cache, pics);
  return {
    ready: urls.length - missing.length,
    total: urls.length,
    pictures: { ready: pics.length - picsMissing.length, total: pics.length },
  };
}

let running: Promise<PreloadResult | 'offline' | 'unavailable'> | undefined;

/**
 * Starts the download when online; never throws (play must never be blocked). One run at a
 * time: the app calls it at start, when it comes back on screen and when the phone goes
 * online (S19b: an app resumed from memory never re-ran it).
 */
export function startPreload(): Promise<PreloadResult | 'offline' | 'unavailable'> {
  running ??= runPreload().finally(() => {
    running = undefined;
  });
  return running;
}

async function runPreload(): Promise<PreloadResult | 'offline' | 'unavailable'> {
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
      extra: pictureUrls(basePack().words),
    });
    return result;
  } catch (error) {
    console.warn('[parole] audio download failed', error);
    return 'incomplete';
  } finally {
    emit(null);
  }
}
