import type { AudioManifest } from '@parole/content';
import { describe, expect, it, vi } from 'vitest';
import { createMissingClipsRepo } from '../data/missingClips';
import { dbOnce } from '../data/testing';
import { CLIP_MISSING, type ClipMissingEvent, createPlayer, pickRecording } from './player';

const entry = {
  file: 'clips/_silence.mp3',
  durationMs: 324,
  sha256: 'a'.repeat(64),
  source: 'placeholder' as const,
  review: 'pending' as const,
};
const manifest: AudioManifest = {
  version: 1,
  clips: { 'it/word/mano/normal': entry, 'it/word/nave/normal': entry },
};

/** A fake audio element: `play()` resolves, then `ended` (or `error`) fires when the test says. */
class FakeAudio {
  src = '';
  currentTime = 0;
  paused = true;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  playError: DOMException | undefined;
  play = vi.fn(() => {
    if (this.playError) return Promise.reject(this.playError);
    this.paused = false;
    return Promise.resolve();
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
  end() {
    this.paused = true;
    this.onended?.();
  }
  fail() {
    this.paused = true;
    this.onerror?.();
  }
}

function setup(
  m: AudioManifest | null = manifest,
  playError?: DOMException,
  source?: (url: string) => Promise<string>,
) {
  const audios: FakeAudio[] = [];
  const missing = createMissingClipsRepo(dbOnce());
  const events = new EventTarget();
  const fired: string[] = [];
  events.addEventListener(CLIP_MISSING, (e) => fired.push((e as ClipMissingEvent).detail.clipId));
  const player = createPlayer({
    manifest: async () => m,
    recordMissing: (id) => missing.record(id),
    createAudio: () => {
      const a = new FakeAudio();
      a.playError = playError;
      audios.push(a);
      return a as unknown as HTMLAudioElement;
    },
    events,
    url: ({ file }) => `/audio/${file}`,
    ...(source ? { source } : {}),
  });
  /** The audio element of the most recent play, once it has started. */
  const started = async () => {
    await vi.waitFor(() => expect(audios.some((a) => !a.paused)).toBe(true));
    return audios.find((a) => !a.paused) as FakeAudio;
  };
  return { player, audios, missing, fired, started };
}

describe('player', () => {
  it('plays a clip from the manifest', async () => {
    const { player, started } = setup();
    const p = player.play('it/word/mano/normal');
    const audio = await started();
    expect(audio.src).toBe('/audio/clips/_silence.mp3');
    audio.end();
    expect(await p).toBe('played');
  });

  it('plays the stored copy the source gives, not the URL (S19b: silent phone offline)', async () => {
    const asked: string[] = [];
    const { player, started } = setup(manifest, undefined, async (url) => {
      asked.push(url);
      return 'blob:stored-copy';
    });
    const p = player.play('it/word/mano/normal');
    const audio = await started();
    expect(asked).toEqual(['/audio/clips/_silence.mp3']);
    expect(audio.src).toBe('blob:stored-copy');
    audio.end();
    expect(await p).toBe('played');
    expect(player.failure()).toBeUndefined();
  });

  it("remembers why a clip failed, for the parents' sound test", async () => {
    const { player, started } = setup();
    const p = player.play('it/word/mano/normal');
    (await started()).fail();
    expect(await p).toBe('missing');
    expect(player.failure()).toMatch(/^it\/word\/mano\/normal: media error .*\(network\)$/);
    expect(await player.play('it/word/zzz/normal')).toBe('missing');
    expect(player.failure()).toBe('it/word/zzz/normal: not in the manifest');
  });

  it('logs a clip that is not in the manifest and fires clip-missing', async () => {
    const { player, missing, fired } = setup();
    expect(await player.play('it/word/zzz/normal')).toBe('missing');
    expect(fired).toEqual(['it/word/zzz/normal']);
    await vi.waitFor(async () =>
      expect(await missing.all()).toMatchObject([{ clipId: 'it/word/zzz/normal', count: 1 }]),
    );
  });

  it('treats a failed load (offline, not cached) as missing', async () => {
    const { player, missing, started } = setup();
    const p = player.play('it/word/mano/normal');
    (await started()).fail();
    expect(await p).toBe('missing');
    await vi.waitFor(async () => expect(await missing.all()).toHaveLength(1));
  });

  it('treats every clip as missing when there is no manifest', async () => {
    const { player, fired } = setup(null);
    expect(await player.play('it/word/mano/normal')).toBe('missing');
    expect(fired).toHaveLength(1);
  });

  it('stops the current clip when a new one starts', async () => {
    const { player, started } = setup();
    const first = player.play('it/word/mano/normal');
    const a1 = await started();
    const second = player.play('it/word/nave/normal');
    expect(await first).toBe('stopped');
    expect(a1.pause).toHaveBeenCalled();
    (await started()).end();
    expect(await second).toBe('played');
  });

  it('stop() cuts the clip short', async () => {
    const { player, started } = setup();
    const p = player.play('it/word/mano/normal');
    await started();
    player.stop();
    expect(await p).toBe('stopped');
  });

  it('reports a play the browser blocked without logging it as missing', async () => {
    const { player, fired } = setup(manifest, new DOMException('no tap yet', 'NotAllowedError'));
    expect(await player.play('it/word/mano/normal')).toBe('blocked');
    expect(fired).toEqual([]);
  });

  it('plays a sequence in order and stops it early on stop()', async () => {
    const { player, started } = setup();
    const seq = player.playSequence(['it/word/mano/normal', 'it/word/nave/normal'], 5);
    (await started()).end();
    const second = await started();
    expect(second.src).toBe('/audio/clips/_silence.mp3');
    player.stop();
    expect(await seq).toEqual(['played', 'stopped']);
  });

  it('alternates the voice of clips with variants once per session (nextVoice)', async () => {
    const isabella = { ...entry, file: 'clips/mano.isabella.mp3', voice: 'it-IT-IsabellaNeural' };
    const m: AudioManifest = {
      version: 1,
      clips: {
        'it/word/mano/normal': { ...entry, file: 'clips/mano.mp3', variants: [isabella] },
        'it/ui/riprova': { ...entry, file: 'clips/riprova.mp3' },
      },
    };
    const { player, audios } = setup(m);
    const srcOf = async (id: string) => {
      const p = player.play(id);
      await vi.waitFor(() => expect(audios.some((a) => !a.paused)).toBe(true));
      const a = audios.find((x) => !x.paused) as FakeAudio;
      a.end();
      await p;
      return a.src;
    };
    expect(await srcOf('it/word/mano/normal')).toBe('/audio/clips/mano.mp3');
    player.nextVoice();
    expect(await srcOf('it/word/mano/normal')).toBe('/audio/clips/mano.isabella.mp3');
    expect(await srcOf('it/ui/riprova')).toBe('/audio/clips/riprova.mp3');
    player.nextVoice();
    expect(await srcOf('it/word/mano/normal')).toBe('/audio/clips/mano.mp3');
  });
});

describe('pickRecording', () => {
  const alt = { ...entry, file: 'b.mp3' };
  it('skips flagged alt recordings', () => {
    const e = { ...entry, file: 'a.mp3', variants: [{ ...alt, review: 'flagged' as const }] };
    expect(pickRecording(e, 1).file).toBe('a.mp3');
    expect(pickRecording({ ...e, variants: [alt] }, 1).file).toBe('b.mp3');
    expect(pickRecording({ ...e, variants: [alt] }, 2).file).toBe('a.mp3');
  });
});
