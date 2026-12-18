import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { type AudioManifest, audioManifestSchema, loadLanguage } from '@parole/content';
import { clip, requiredClips } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { checkManifest, clipFile, clipStageOrders, recordings, voiceSlug } from './manifest';
import { MANIFEST_PATH, PACKAGE_DIR } from './paths';
import { silentMp3 } from './silence';

const manifest = audioManifestSchema.parse(JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')));
const it_ = loadLanguage('it');
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

describe('manifest.json', () => {
  it('has a clip for every id the Italian pack needs (run `pnpm audio:generate` if not)', () => {
    const missing = requiredClips(it_).filter((id) => !(id in manifest.clips));
    expect(missing).toEqual([]);
  });

  it('points only at files that exist, with matching hashes', () => {
    for (const r of Object.values(manifest.clips).flatMap(recordings)) {
      const path = join(PACKAGE_DIR, r.file);
      expect(existsSync(path), r.file).toBe(true);
      expect(sha(readFileSync(path)), r.file).toBe(r.sha256);
    }
    // Hashes ~3,700 files (S22b): slow when the whole suite runs at once.
  }, 60_000);
});

describe('file names', () => {
  it('gives alt voices a short suffix and the primary voice none', () => {
    expect(voiceSlug('it-IT-IsabellaNeural')).toBe('isabella');
    expect(voiceSlug('it-IT-IsabellaMultilingualNeural')).toBe('isabella');
    expect(voiceSlug('it-IT-Neural2-A')).toBe('neural2-a');
    expect(clipFile('it/word/mano/normal')).toBe('clips/it/word/mano/normal.mp3');
    // Windows device names get a trailing _ (S22b: the word and syllable "con").
    expect(clipFile('it/syllable/con')).toBe('clips/it/syllable/con_.mp3');
    expect(clipFile('it/word/con/slow')).toBe('clips/it/word/con_/slow.mp3');
    expect(clipFile('it/word/cono/slow')).toBe('clips/it/word/cono/slow.mp3');
    expect(clipFile('it/word/mano/normal', 'it-IT-IsabellaNeural')).toBe(
      'clips/it/word/mano/normal.isabella.mp3',
    );
  });

  it('keeps file names ASCII (accents are escaped, so pa and pà never clash)', () => {
    expect(clipFile('it/syllable/pà')).toBe('clips/it/syllable/p_u00e0.mp3');
    expect(clipFile('it/syllable/pa\u0300')).toBe('clips/it/syllable/p_u00e0.mp3'); // NFD input
    for (const r of Object.values(manifest.clips).flatMap(recordings))
      expect(r.file, r.file).toMatch(/^[\x20-\x7e]+$/);
  });
});

describe('clipStageOrders', () => {
  const orders = clipStageOrders(it_);
  const stage = (id: string) => it_.curriculum.find((s) => s.id === id)?.order;

  it('gives every required clip a stage, UI phrases stage 0', () => {
    expect(requiredClips(it_).filter((id) => !orders.has(id))).toEqual([]);
    expect(orders.get(clip.ui('bravissima'))).toBe(0);
  });

  it('follows words, letters and sentences', () => {
    expect(orders.get(clip.word('mano', 'slow'))).toBe(stage('s-t-n'));
    expect(orders.get(clip.letter('m', 'sound'))).toBe(stage('m-p-l'));
    expect(orders.get(clip.letter('a', 'sound'))).toBe(stage('vowels'));
    expect(orders.get(clip.sentence('s001'))).toBe(stage('clusters'));
    expect(orders.get(clip.syllable('ma'))).toBe(stage('m-p-l'));
  });
});

// Each test hashes every clip file (~4.7 s alone): more room under a busy `pnpm check`.
describe('checkManifest', { timeout: 30_000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'parole-audio-'));
  const bytes = silentMp3().bytes;
  const real = (file: string) => {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), bytes);
    return {
      file,
      durationMs: 300,
      sha256: sha(bytes),
      source: 'tts' as const,
      review: 'pending' as const,
    };
  };
  const full = (): AudioManifest => ({
    version: 1,
    clips: Object.fromEntries(requiredClips(it_).map((id) => [id, real(clipFile(id))])),
  });

  it('passes when every clip is real and counts pending reviews', () => {
    const r = checkManifest(full(), it_, dir);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.pending).toBe(requiredClips(it_).length);
  });

  it('fails for a missing early clip, warns for a later one', () => {
    const m = full();
    delete m.clips[clip.word('mano')];
    delete m.clips[clip.sentence('s001')]; // clusters, after doubles
    const r = checkManifest(m, it_, dir);
    expect(r.errors).toEqual(['it/word/mano/normal: not in the manifest']);
    expect(r.warnings).toEqual(['it/sentence/s001/normal: not in the manifest']);
  });

  it('treats placeholders, missing variant files and bad hashes as missing', () => {
    const m = full();
    const mano = m.clips[clip.word('mano')];
    if (!mano) throw new Error('no mano');
    mano.variants = [{ ...mano, file: 'clips/nope.mp3' }];
    const ui = m.clips[clip.ui('riprova')];
    if (ui) ui.source = 'placeholder';
    const sole = m.clips[clip.word('sole')];
    if (sole) sole.sha256 = 'f'.repeat(64);
    const r = checkManifest(m, it_, dir);
    expect(r.errors.sort()).toEqual([
      'it/ui/riprova: still a silent placeholder',
      'it/word/mano/normal: clips/nope.mp3 is missing',
      `it/word/sole/normal: ${clipFile(clip.word('sole'))} has the wrong hash`,
    ]);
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
