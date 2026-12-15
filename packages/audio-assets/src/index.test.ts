import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { audioManifestSchema, loadLanguage } from '@parole/content';
import { requiredClips } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { placeholderManifest, SILENCE_FILE } from './manifest';
import { MANIFEST_PATH, PACKAGE_DIR } from './paths';
import { silentMp3 } from './silence';

const manifest = audioManifestSchema.parse(JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')));

describe('manifest.json', () => {
  it('has a clip for every id the Italian pack needs (run `pnpm audio:placeholders` if not)', () => {
    const missing = requiredClips(loadLanguage('it')).filter((id) => !(id in manifest.clips));
    expect(missing).toEqual([]);
  });

  it('points only at files that exist, with matching hashes', () => {
    for (const entry of new Set(Object.values(manifest.clips))) {
      const path = join(PACKAGE_DIR, entry.file);
      expect(existsSync(path), entry.file).toBe(true);
      const sha = createHash('sha256').update(readFileSync(path)).digest('hex');
      expect(sha, entry.file).toBe(entry.sha256);
    }
  });
});

describe('silentMp3', () => {
  it('is about 0.3 s of MPEG-1 Layer III frames', () => {
    const { bytes, durationMs } = silentMp3();
    expect(durationMs).toBeGreaterThanOrEqual(300);
    expect(durationMs).toBeLessThan(400);
    expect(bytes.length % 144).toBe(0);
    expect([...bytes.slice(0, 4)]).toEqual([0xff, 0xfb, 0x18, 0xc0]);
  });
});

describe('placeholderManifest', () => {
  const silence = { sha256: 'a'.repeat(64), durationMs: 324 };

  it('points every id at the shared silent file', () => {
    const m = placeholderManifest(['b', 'a'], silence);
    expect(m.version).toBe(1);
    expect(Object.keys(m.clips)).toEqual(['a', 'b']);
    expect(m.clips.a).toMatchObject({ file: SILENCE_FILE, source: 'placeholder' });
  });

  it('keeps the version when nothing changed and bumps it when ids change', () => {
    const m1 = placeholderManifest(['a'], silence);
    expect(placeholderManifest(['a'], silence, m1).version).toBe(1);
    expect(placeholderManifest(['a', 'b'], silence, m1).version).toBe(2);
  });

  it('keeps real clips', () => {
    const real = {
      ...silence,
      file: 'clips/it/a.mp3',
      source: 'human' as const,
      review: 'ok' as const,
    };
    const prev = { version: 3, clips: { a: real } };
    const m = placeholderManifest(['a'], silence, prev);
    expect(m.clips.a).toEqual(real);
    expect(m.version).toBe(3);
  });
});
