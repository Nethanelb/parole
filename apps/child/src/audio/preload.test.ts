import type { AudioManifest, ClipEntry } from '@parole/content';
import { describe, expect, it, vi } from 'vitest';
import { AUDIO_CACHE, BATCH_SIZE, preloadClips } from './preload';

const entry = (file: string): ClipEntry => ({
  file,
  durationMs: 300,
  sha256: 'a'.repeat(64),
  source: 'placeholder',
  review: 'pending',
});

function manifestWith(files: string[], version = 1): AudioManifest {
  return { version, clips: Object.fromEntries(files.map((f, i) => [`it/x/${i}`, entry(f)])) };
}

/** An in-memory CacheStorage with one cache; `failing` URLs reject on add. */
function fakeCaches(failing: Set<string> = new Set()) {
  const stored = new Set<string>();
  const opened: string[] = [];
  const cache = {
    match: async (u: string) => (stored.has(u) ? new Response('') : undefined),
    add: vi.fn(async (u: string) => {
      if (failing.has(u)) throw new TypeError('offline');
      stored.add(u);
    }),
  };
  const caches = {
    open: async (name: string) => {
      opened.push(name);
      return cache;
    },
  } as unknown as CacheStorage;
  return { caches, cache, stored, opened };
}

describe('preloadClips', () => {
  it('downloads each file once, in batches of 20, reporting progress, then marks it done', async () => {
    const files = Array.from({ length: 45 }, (_, i) => `clips/${i}.mp3`);
    // Every file twice: placeholders share files, so each is fetched once.
    const m = manifestWith([...files, ...files], 3);
    const { caches, cache, stored, opened } = fakeCaches();
    const progress: number[] = [];
    const markDone = vi.fn(async () => {});
    const r = await preloadClips({
      manifest: m,
      caches,
      done: undefined,
      markDone,
      onProgress: (f) => progress.push(f),
      url: (f) => `/a/${f}`,
    });
    expect(r).toBe('done');
    expect(opened).toEqual([AUDIO_CACHE]);
    expect(cache.add).toHaveBeenCalledTimes(45);
    expect(stored.size).toBe(45);
    expect(progress).toEqual([0, BATCH_SIZE / 45, (2 * BATCH_SIZE) / 45, 1]);
    expect(markDone).toHaveBeenCalledWith(3);
  });

  it('skips work when this manifest version is already cached', async () => {
    const { caches, cache } = fakeCaches();
    const r = await preloadClips({
      manifest: manifestWith(['clips/a.mp3'], 2),
      caches,
      done: { version: 2 },
      markDone: async () => {},
    });
    expect(r).toBe('already');
    expect(cache.add).not.toHaveBeenCalled();
  });

  it('does not mark done when a download fails, and retries only what is missing', async () => {
    const m = manifestWith(['clips/a.mp3', 'clips/b.mp3']);
    const fake = fakeCaches(new Set(['/a/clips/b.mp3']));
    const markDone = vi.fn(async () => {});
    const deps = {
      manifest: m,
      caches: fake.caches,
      done: undefined,
      markDone,
      url: (f: string) => `/a/${f}`,
    };
    expect(await preloadClips(deps)).toBe('incomplete');
    expect(markDone).not.toHaveBeenCalled();
    expect(fake.stored.has('/a/clips/a.mp3')).toBe(true);
  });

  it('downloads the alt-voice variants too', async () => {
    const m: AudioManifest = {
      version: 1,
      clips: {
        'it/word/mano/normal': { ...entry('clips/m.mp3'), variants: [entry('clips/m.i.mp3')] },
      },
    };
    const fake = fakeCaches();
    const result = await preloadClips({
      manifest: m,
      caches: fake.caches,
      done: undefined,
      markDone: async () => {},
      url: (f) => `/a/${f}`,
    });
    expect(result).toBe('done');
    expect([...fake.stored].sort()).toEqual(['/a/clips/m.i.mp3', '/a/clips/m.mp3']);
  });
});
