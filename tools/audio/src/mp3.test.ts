import { silentMp3 } from '@parole/audio-assets';
import { describe, expect, it } from 'vitest';
import { mp3DurationMs, readMp3, trimTrailingSilence } from './mp3';

/** One MPEG-2 Layer III frame as Azure sends it: 48 kbps, 24 kHz, mono, 144 bytes. */
function frame(gain: number, bigValues = gain ? 200 : 0): Uint8Array {
  const f = new Uint8Array(144);
  f.set([0xff, 0xf3, 0x64, 0xc4]);
  // Side info from bit 32: main_data_begin (8), private (1), then part2_3_length (12),
  // big_values (9), global_gain (8).
  let pos = 32 + 9;
  const put = (value: number, n: number) => {
    for (let k = n - 1; k >= 0; k--, pos++)
      if ((value >> k) & 1) f[pos >> 3] = (f[pos >> 3] ?? 0) | (1 << (7 - (pos & 7)));
  };
  put(gain ? 900 : 0, 12);
  put(bigValues, 9);
  put(gain, 8);
  return f;
}

function file(gains: number[], prefix: number[] = []): Uint8Array {
  const parts = [new Uint8Array(prefix), ...gains.map((g) => frame(g))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
}

describe('readMp3', () => {
  it('reads MPEG-2 frames: 576 samples at 24 kHz = 24 ms each', () => {
    const info = readMp3(file([0, 170, 180, 130, 0]));
    expect(info.frames).toHaveLength(5);
    expect(info.sampleRate).toBe(24000);
    expect(info.channels).toBe(1);
    expect(info.durationMs).toBe(120);
    expect(info.frames.map((f) => f.gain)).toEqual([0, 170, 180, 130, 0]);
  });

  it('reads MPEG-1 frames (the silent placeholder: 36 ms each)', () => {
    const { bytes, durationMs } = silentMp3();
    expect(mp3DurationMs(bytes)).toBe(durationMs);
  });

  it('skips an ID3v2 tag', () => {
    const id3 = [0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 3, 1, 2, 3];
    const info = readMp3(file([170, 170], id3));
    expect(info.start).toBe(13);
    expect(info.frames).toHaveLength(2);
  });

  it('a gain counts only when the granule has coded values', () => {
    const f = frame(210, 0); // Azure's digital-silence frames: gain 210, no values
    expect(readMp3(f).frames[0]?.gain).toBe(0);
  });

  it('throws on something that is not an MP3', () => {
    expect(() => readMp3(new TextEncoder().encode('<html>error</html>'))).toThrow(/not an MP3/);
  });
});

describe('trimTrailingSilence', () => {
  it('keeps 5 frames after the last speech frame and drops the rest', () => {
    const gains = [0, 0, 121, 170, 180, 176, 150, 138, 134, 132, 131, 131, 130, 132, 131, 0];
    const out = trimTrailingSilence(file(gains));
    // Last speech frame (≥ 145) is index 6, so frames 0..11 stay.
    expect(readMp3(out).frames.map((f) => f.gain)).toEqual(gains.slice(0, 12));
  });

  it('leaves a clip with a short tail, or no speech at all, as it is', () => {
    const short = file([0, 170, 180, 130, 0]);
    expect(trimTrailingSilence(short)).toBe(short);
    const quiet = file([0, 120, 130, 0]);
    expect(trimTrailingSilence(quiet)).toBe(quiet);
  });
});
