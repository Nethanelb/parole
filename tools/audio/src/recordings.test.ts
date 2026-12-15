import { loadLanguage } from '@parole/content';
import { describe, expect, it } from 'vitest';
import { clipIdForName, ffmpegArgs, recordingChecklist } from './recordings';

describe('clipIdForName', () => {
  it('maps phone file names to clip ids', () => {
    expect(clipIdForName('mano.m4a', 'it')).toBe('it/word/mano/normal');
    expect(clipIdForName('Mano.M4A', 'it')).toBe('it/word/mano/normal');
    expect(clipIdForName('suono-m.wav', 'it')).toBe('it/letter/m/sound');
    expect(clipIdForName('nome-b.mp3', 'it')).toBe('it/letter/b/name');
    expect(clipIdForName('sillaba-gli.m4a', 'it')).toBe('it/syllable/gli');
    expect(clipIdForName('frase-s001.m4a', 'it')).toBe('it/sentence/s001/normal');
    expect(clipIdForName('ui-riprova.m4a', 'it')).toBe('it/ui/riprova');
  });

  it('rejects names that are not a clip', () => {
    expect(clipIdForName('ui-nope.m4a', 'it')).toBeUndefined();
    expect(clipIdForName('Recording 12.m4a', 'it')).toBeUndefined();
  });
});

describe('ffmpegArgs', () => {
  it('trims both ends, evens loudness and writes mono 24 kHz 48 kbps MP3', () => {
    const a = ffmpegArgs('in.m4a', 'out.mp3');
    expect(a.slice(a.indexOf('-i'), a.indexOf('-i') + 2)).toEqual(['-i', 'in.m4a']);
    expect(a[a.indexOf('-af') + 1]).toMatch(
      /silenceremove.*areverse.*silenceremove.*areverse,loudnorm/,
    );
    expect(a.join(' ')).toContain('-ac 1 -ar 24000 -codec:a libmp3lame -b:a 48k out.mp3');
  });
});

describe('recordingChecklist', () => {
  it('lists every letter sound and the words up to the stage, by stage', () => {
    const md = recordingChecklist(loadLanguage('it'), 'doubles');
    expect(md).toContain('| M | /m/ | `suono-m` |');
    expect(md).toContain('`mano`');
    expect(md).not.toMatch(/## .*Gruppi|clusters/i);
  });
});
