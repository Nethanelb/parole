import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mockAdapter, type TtsAdapter, type Voice } from './adapters';
import { AUDITION_ITEMS, auditionHtml, pickVoices, runAudition, voiceDir } from './audition';

const v = (
  vendor: Voice['vendor'],
  name: string,
  gender: Voice['gender'],
  kind?: string,
): Voice => ({
  vendor,
  name,
  locale: 'it-IT',
  gender,
  ...(kind ? { kind } : {}),
});

describe('audition items', () => {
  it('are 20 fixed items with unique ids and cover what the session file names', () => {
    expect(AUDITION_ITEMS).toHaveLength(20);
    const ids = AUDITION_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(20);
    for (const id of ['mano', 'nave', 'zaino', 'gnomo', 'chiave', 'palla', 'sole', 'sale', 'ma-no'])
      expect(ids).toContain(id);
    for (const s of ['m', 's', 'dz', 'v'])
      expect(AUDITION_ITEMS.find((i) => i.id === `sound-${s}`)?.ssml).toMatch(
        new RegExp(`ph="${s}ː?"`),
      );
    expect(ids.filter((id) => id.startsWith('sentence-'))).toHaveLength(2);
  });
});

describe('pickVoices', () => {
  const voices = [
    v('google', 'it-IT-Standard-A', 'female', 'Standard'),
    v('google', 'it-IT-Wavenet-A', 'female', 'Wavenet'),
    v('google', 'it-IT-Neural2-C', 'male', 'Neural2'),
    v('google', 'it-IT-Neural2-A', 'female', 'Neural2'),
    v('azure', 'it-IT-ElsaNeural', 'female', 'Neural'),
    v('azure', 'it-IT-DiegoNeural', 'male', 'Neural'),
  ];

  it('keeps Neural2/Wavenet and Azure neural voices, female first', () => {
    expect(pickVoices(voices, { max: 10 }).map((x) => x.name)).toEqual([
      'it-IT-ElsaNeural',
      'it-IT-Neural2-A',
      'it-IT-Wavenet-A',
      'it-IT-DiegoNeural',
      'it-IT-Neural2-C',
    ]);
    expect(pickVoices(voices.filter((x) => x.vendor === 'google'))).toHaveLength(3);
  });

  it('picks by name when asked', () => {
    expect(pickVoices(voices, { names: ['it-IT-Standard-A'] }).map((x) => x.name)).toEqual([
      'it-IT-Standard-A',
    ]);
  });
});

describe('runAudition + grid', () => {
  it('writes one MP3 per item and voice, keeps going after a failure, and builds the grid', async () => {
    const out = mkdtempSync(join(tmpdir(), 'parole-audition-'));
    const mock = mockAdapter();
    const voices = await mock.listVoices('it-IT');
    const flaky: TtsAdapter = {
      ...mock,
      async synth(req) {
        if (req.ssml.includes('gnomo') && req.voice.name.endsWith('B')) throw new Error('nope');
        return mock.synth(req);
      },
    };
    const cols = await runAudition(new Map([['mock', flaky]]), voices, out);
    expect(cols).toHaveLength(2);
    const [a, b] = cols;
    expect(existsSync(join(out, voiceDir(voices[0] as Voice), 'mano.mp3'))).toBe(true);
    expect(Object.values(a?.cells ?? {}).every((c) => c.ok)).toBe(true);
    expect(b?.cells.gnomo).toEqual({ ok: false, error: 'nope' });
    expect(b?.cells.palla).toEqual({ ok: true });

    const html = auditionHtml(cols);
    expect(html.match(/data-src=/g)).toHaveLength(39);
    expect(html).toContain(`data-src="${a?.dir}/mano.mp3"`);
    expect(html).toContain('localStorage');
    expect(html).toContain('aria-label="Notes on it-IT-Mock-A"');
    expect(html).not.toMatch(/https?:\/\//);
    expect(
      readFileSync(join(out, voiceDir(voices[0] as Voice), 'mano.mp3')).length,
    ).toBeGreaterThan(0);
  });
});
