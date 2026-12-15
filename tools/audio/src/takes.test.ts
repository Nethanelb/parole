// @vitest-environment node
import { silentMp3 } from '@parole/audio-assets';
import type { AudioManifest } from '@parole/content';
import { describe, expect, it } from 'vitest';
import { applyPick, parsePicks, takeFile, withLangTag } from './takes';

const manifest: AudioManifest = {
  version: 7,
  clips: {
    'it/syllable/ra': {
      file: 'clips/it/syllable/ra.mp3',
      durationMs: 500,
      sha256: 'a'.repeat(64),
      source: 'tts',
      voice: 'it-IT-Isabella:DragonHDLatestNeural',
      review: 'pending',
      genHash: 'keep-me',
    },
  },
};

describe('takes', () => {
  it('a pick replaces the recording, keeps genHash (so generate keeps it) and marks it ok', () => {
    const bytes = silentMp3(400).bytes;
    const m = applyPick(manifest, 'it/syllable/ra', bytes);
    const e = m.clips['it/syllable/ra'];
    expect(e?.genHash).toBe('keep-me');
    expect(e?.review).toBe('ok');
    expect(e?.sha256).not.toBe('a'.repeat(64));
    expect(e?.durationMs).toBeGreaterThan(0);
    expect(m.version).toBe(8);
    expect(() => applyPick(manifest, 'it/syllable/xx', bytes)).toThrow(/not in the manifest/);
  });

  it('parses picks and take paths', () => {
    expect(parsePicks('it/syllable/ra=2,it/letter/a/sound=0')).toEqual([
      ['it/syllable/ra', 2],
      ['it/letter/a/sound', 0],
    ]);
    expect(() => parsePicks('it/syllable/ra=x')).toThrow(/bad pick/);
    expect(takeFile('it/syllable/ra', 1)).toBe('it/syllable/ra/1.mp3');
  });

  it('wraps the body in a lang tag', () => {
    expect(withLangTag('<speak xml:lang="it-IT">le</speak>', 'it-IT')).toBe(
      '<speak xml:lang="it-IT"><lang xml:lang="it-IT">le</lang></speak>',
    );
    expect(() => withLangTag('le', 'it-IT')).toThrow();
  });
});
