// @vitest-environment node
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { silentMp3 } from '@parole/audio-assets';
import { type AudioManifest, audioManifestSchema, loadLanguage } from '@parole/content';
import { clip } from '@parole/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { applyReview, createReviewServer, reviewRows } from './review';

const pack = loadLanguage('it');
const rec = (file: string, voice = 'it-IT-PalmiraNeural') => ({
  file,
  durationMs: 700,
  sha256: 'a'.repeat(64),
  source: 'tts' as const,
  voice,
  review: 'pending' as const,
});
const manifest: AudioManifest = {
  version: 3,
  clips: {
    [clip.word('mano')]: {
      ...rec('clips/it/word/mano/normal.mp3'),
      variants: [rec('clips/it/word/mano/normal.isabella.mp3', 'it-IT-IsabellaNeural')],
    },
    [clip.ui('riprova')]: rec('clips/it/ui/riprova.mp3'),
  },
};

describe('reviewRows and applyReview', () => {
  it('lists one row per recording with what it says', () => {
    const rows = reviewRows(manifest, pack);
    expect(rows.map((r) => [r.label, r.voice, r.kind])).toEqual([
      ['mano', 'it-IT-PalmiraNeural', 'word'],
      ['mano', 'it-IT-IsabellaNeural', 'word'],
      ['Riprova.', 'it-IT-PalmiraNeural', 'ui'],
    ]);
  });

  it('approves or flags one recording (variants too) without touching the input', () => {
    const flagged = applyReview(
      manifest,
      'clips/it/word/mano/normal.isabella.mp3',
      'flagged',
      ' stress ',
    );
    expect(flagged.clips[clip.word('mano')]?.variants?.[0]).toMatchObject({
      review: 'flagged',
      note: 'stress',
    });
    expect(flagged.clips[clip.word('mano')]?.review).toBe('pending');
    expect(manifest.clips[clip.word('mano')]?.variants?.[0]?.review).toBe('pending');
    const ok = applyReview(flagged, 'clips/it/word/mano/normal.isabella.mp3', 'ok');
    expect(ok.clips[clip.word('mano')]?.variants?.[0]?.note).toBeUndefined();
    expect(() => applyReview(manifest, 'clips/nope.mp3', 'ok')).toThrow();
  });
});

describe('review server', () => {
  const dir = mkdtempSync(join(tmpdir(), 'parole-review-'));
  const manifestPath = join(dir, 'manifest.json');
  const server = createReviewServer({ manifestPath, dir, pack });
  let base = '';

  beforeAll(async () => {
    writeFileSync(manifestPath, JSON.stringify(manifest));
    mkdirSync(join(dir, 'clips/it/ui'), { recursive: true });
    writeFileSync(join(dir, 'clips/it/ui/riprova.mp3'), silentMp3().bytes);
    copyFileSync(manifestPath, join(dir, 'secret.mp3'));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => server.close());

  it('serves the page, the rows and the clip files', async () => {
    expect(await (await fetch(`${base}/`)).text()).toContain('Review audio clips');
    expect(await (await fetch(`${base}/api/clips`)).json()).toHaveLength(3);
    const res = await fetch(`${base}/clips/it/ui/riprova.mp3`);
    expect(res.headers.get('content-type')).toBe('audio/mpeg');
    expect((await res.arrayBuffer()).byteLength).toBe(silentMp3().bytes.length);
  });

  it('never serves files outside clips/', async () => {
    expect((await fetch(`${base}/clips/..%2Fsecret.mp3`)).status).toBe(404);
    expect((await fetch(`${base}/clips/..%2Fmanifest.json`)).status).toBe(404);
  });

  it('writes a decision back to the manifest file', async () => {
    const res = await fetch(`${base}/api/review`, {
      method: 'POST',
      body: JSON.stringify({
        file: 'clips/it/ui/riprova.mp3',
        review: 'flagged',
        note: 'too fast',
      }),
    });
    expect(res.status).toBe(200);
    const saved = audioManifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')));
    expect(saved.clips[clip.ui('riprova')]).toMatchObject({ review: 'flagged', note: 'too fast' });
    expect(saved.version).toBe(3);
    const bad = await fetch(`${base}/api/review`, {
      method: 'POST',
      body: JSON.stringify({ file: 'clips/it/ui/riprova.mp3', review: 'great' }),
    });
    expect(bad.status).toBe(400);
  });
});
