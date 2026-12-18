import type { AudioManifest, ClipEntry } from '@parole/content';
import { describe, expect, it, vi } from 'vitest';
import { clipUrl } from './manifest';
import { AUDIO_CACHE, BATCH_SIZE, fingerprint, preloadClips } from './preload';

const entry = (file: string, sha256 = 'a'.repeat(64)): ClipEntry => ({
  file,
  durationMs: 300,
  sha256,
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
    keys: async () => [...stored].map((u) => new Request(new URL(u, 'http://local/'))),
    delete: vi.fn(async (r: Request) => {
      const u = new URL(r.url);
      return stored.delete(decodeURIComponent(u.pathname) + u.search);
    }),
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
      url: ({ file }) => `/a/${file}`,
    });
    expect(r).toBe('done');
    expect(opened).toEqual([AUDIO_CACHE]);
    expect(cache.add).toHaveBeenCalledTimes(45);
    expect(stored.size).toBe(45);
    expect(progress).toEqual([0, BATCH_SIZE / 45, (2 * BATCH_SIZE) / 45, 1]);
    expect(markDone).toHaveBeenCalledWith(3, fingerprint(files.map((f) => `/a/${f}`)));
  });

  it('skips work when every clip is in the cache, and fixes a stale marker', async () => {
    const { caches, cache, stored } = fakeCaches();
    const u = clipUrl(entry('clips/a.mp3'));
    stored.add(u);
    const markDone = vi.fn(async () => {});
    const progress: number[] = [];
    const r = await preloadClips({
      manifest: manifestWith(['clips/a.mp3'], 2),
      caches,
      done: { version: 1 },
      markDone,
      onProgress: (f) => progress.push(f),
    });
    expect(r).toBe('already');
    expect(cache.add).not.toHaveBeenCalled();
    expect(progress).toEqual([]);
    expect(markDone).toHaveBeenCalledWith(2, fingerprint([u]));
  });

  it('trusts the cache, not the marker: an emptied cache downloads again (S19b)', async () => {
    // The marker says all is done, but the clips are not there (an evicted cache, or a phone
    // that ran old code): before, the download was skipped and the phone was silent offline.
    const { caches, cache } = fakeCaches();
    const u = clipUrl(entry('clips/a.mp3'));
    const r = await preloadClips({
      manifest: manifestWith(['clips/a.mp3'], 2),
      caches,
      done: { version: 2, urls: fingerprint([u]) },
      markDone: async () => {},
    });
    expect(r).toBe('done');
    expect(cache.add).toHaveBeenCalledWith(u);
  });

  it('downloads again when the URLs changed at the same version (no sound offline, 2026-12-16)', async () => {
    // Her phone: version 126 marked done with path-only URLs; #29 added `?v=hash` without a
    // version bump, so the download was skipped and every hashed URL missed the cache offline.
    const url = (r: { file: string; sha256: string }) => clipUrl(r, '/a/');
    const fake = fakeCaches();
    fake.stored.add('/a/clips/a.mp3');
    const markDone = vi.fn(async () => {});
    const r = await preloadClips({
      manifest: manifestWith(['clips/a.mp3'], 126),
      caches: fake.caches,
      done: { version: 126 },
      markDone,
      url,
    });
    expect(r).toBe('done');
    expect([...fake.stored]).toEqual([`/a/clips/a.mp3?v=${'a'.repeat(16)}`]);
    expect(markDone).toHaveBeenCalledWith(126, fingerprint([...fake.stored]));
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
      url: ({ file }: { file: string }) => `/a/${file}`,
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
      url: ({ file }) => `/a/${file}`,
    });
    expect(result).toBe('done');
    expect([...fake.stored].sort()).toEqual(['/a/clips/m.i.mp3', '/a/clips/m.mp3']);
  });

  it('downloads a clip remade at the same path, and drops the old take (2026-12-16 bug)', async () => {
    // Her device had the old "pa" (heard "pia") cached at clips/pa.mp3: the new take at the
    // same path was skipped as "already cached". URLs carry the hash, so a new take is new.
    const url = (r: { file: string; sha256: string }) => clipUrl(r, '/a/');
    const before: AudioManifest = {
      version: 1,
      clips: { 'it/syllable/pa': entry('clips/pa.mp3') },
    };
    const after: AudioManifest = {
      version: 2,
      clips: { 'it/syllable/pa': entry('clips/pa.mp3', 'b'.repeat(64)) },
    };
    const fake = fakeCaches();
    fake.stored.add('/a/clips/pa.mp3'); // cached before URLs had a hash
    await preloadClips({
      manifest: before,
      caches: fake.caches,
      done: undefined,
      markDone: async () => {},
      url,
    });
    expect([...fake.stored]).toEqual([`/a/clips/pa.mp3?v=${'a'.repeat(16)}`]);
    const r = await preloadClips({
      manifest: after,
      caches: fake.caches,
      done: { version: 1 },
      markDone: async () => {},
      url,
    });
    expect(r).toBe('done');
    expect([...fake.stored]).toEqual([`/a/clips/pa.mp3?v=${'b'.repeat(16)}`]);
  });

  it('downloads the pictograms with the clips, and drops one no word uses any more (S22c)', async () => {
    const m = manifestWith(['clips/a.mp3'], 1);
    const { caches, stored } = fakeCaches();
    stored.add('/a/pictures/it/1.png');
    const markDone = vi.fn(async () => {});
    const r = await preloadClips({
      manifest: m,
      caches,
      done: undefined,
      markDone,
      url: ({ file }) => `/a/${file}`,
      extra: ['/a/pictures/it/2.png'],
    });
    expect(r).toBe('done');
    expect([...stored].sort()).toEqual(['/a/clips/a.mp3', '/a/pictures/it/2.png']);
    expect(markDone).toHaveBeenCalledWith(
      1,
      fingerprint(['/a/clips/a.mp3', '/a/pictures/it/2.png']),
    );
  });

  it('never prunes what is not a clip (packs share the cache)', async () => {
    const fake = fakeCaches();
    fake.stored.add('/a/packs/it.json');
    await preloadClips({
      manifest: manifestWith(['clips/a.mp3']),
      caches: fake.caches,
      done: undefined,
      markDone: async () => {},
      url: ({ file }) => `/a/${file}`,
    });
    expect(fake.stored.has('/a/packs/it.json')).toBe(true);
  });
});

describe('clipUrl', () => {
  it('carries the start of the file hash, so a new take is a new URL', () => {
    expect(
      clipUrl(
        { file: 'clips/it/syllable/pa.mp3', sha256: '5754b14b3659a6157e8ef9' + '0'.repeat(42) },
        '/p/audio/',
      ),
    ).toBe('/p/audio/clips/it/syllable/pa.mp3?v=5754b14b3659a615');
  });
});
