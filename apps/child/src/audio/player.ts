/**
 * Plays clips by id from the manifest. There is no speech synthesis here or anywhere in the
 * child app: a missing clip resolves 'missing', is counted in the missing-clips log and fires a
 * `clip-missing` event so the UI can show the word instead.
 */
import type { AudioManifest, ClipEntry, ClipVariant } from '@parole/content';
import { missingClipsRepo } from '../data';
import { clipUrl, loadManifest, type Recording } from './manifest';

/** `stopped`: a newer clip or `stop()` cut it short. `blocked`: the browser refused to play (no tap yet). */
export type PlayResult = 'played' | 'missing' | 'stopped' | 'blocked';

export const CLIP_MISSING = 'clip-missing';
export type ClipMissingEvent = CustomEvent<{ clipId: string }>;

export interface PlayerDeps {
  manifest: () => Promise<AudioManifest | null>;
  recordMissing: (clipId: string) => Promise<void>;
  createAudio: () => HTMLAudioElement;
  events: EventTarget;
  url?: (rec: Recording) => string;
}

const POOL_SIZE = 3;

/**
 * The recording to play for a voice turn: turn 0 is the primary voice, then each alt voice
 * (words and sentences have them, see tools/audio/config.json). Flagged alt recordings are
 * skipped; clips without variants always use the primary voice.
 */
export function pickRecording(entry: ClipEntry, turn: number): ClipVariant {
  const usable = [entry, ...(entry.variants ?? []).filter((v) => v.review !== 'flagged')];
  return usable[turn % usable.length] ?? entry;
}

export function createPlayer(deps: PlayerDeps) {
  const pool: HTMLAudioElement[] = [];
  let next = 0;
  /** Bumped by every play and stop; an older play that sees a newer generation was cut short. */
  let generation = 0;
  let current: { audio: HTMLAudioElement; finish: (r: PlayResult) => void } | undefined;
  /** Which voice words and sentences use; the session screen moves it on every session. */
  let voiceTurn = 0;
  const url = deps.url ?? clipUrl;

  function element(): HTMLAudioElement {
    if (pool.length < POOL_SIZE) pool.push(deps.createAudio());
    const audio = pool[next % pool.length] as HTMLAudioElement;
    next += 1;
    return audio;
  }

  function missing(clipId: string): PlayResult {
    deps.recordMissing(clipId).catch((error: unknown) => {
      console.warn('[parole] could not log missing clip', clipId, error);
    });
    deps.events.dispatchEvent(new CustomEvent(CLIP_MISSING, { detail: { clipId } }));
    return 'missing';
  }

  function stop(): void {
    generation += 1;
    const playing = current;
    current = undefined;
    if (!playing) return;
    playing.audio.pause();
    playing.finish('stopped');
  }

  /** `rate`: playback speed with the pitch kept (1 = as recorded). */
  async function play(clipId: string, rate = 1): Promise<PlayResult> {
    stop();
    const mine = generation;
    const entry = (await deps.manifest())?.clips[clipId];
    if (mine !== generation) return 'stopped';
    if (!entry) return missing(clipId);

    const audio = element();
    const result = await new Promise<PlayResult>((resolve) => {
      let done = false;
      const finish = (r: PlayResult) => {
        if (done) return;
        done = true;
        audio.onended = null;
        audio.onerror = null;
        if (current?.audio === audio) current = undefined;
        resolve(r);
      };
      current = { audio, finish };
      audio.onended = () => finish('played');
      // A failed load (e.g. offline and not cached) is a missing clip.
      audio.onerror = () => finish('missing');
      audio.src = url(pickRecording(entry, voiceTurn));
      audio.currentTime = 0;
      // After setting src: a new source resets the rate to defaultPlaybackRate.
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      audio.preservesPitch = true;
      audio.play().catch((error: unknown) => {
        const name = error instanceof DOMException ? error.name : '';
        if (name === 'NotAllowedError') finish('blocked');
        else if (name === 'AbortError') finish('stopped');
        else finish('missing');
      });
    });
    return result === 'missing' ? missing(clipId) : result;
  }

  /** Plays the clips one after another with `gapMs` between them; stops early if cut short. */
  async function playSequence(ids: readonly string[], gapMs = 0, rate = 1): Promise<PlayResult[]> {
    const results: PlayResult[] = [];
    for (const [i, id] of ids.entries()) {
      if (i > 0 && gapMs > 0) {
        const before = generation;
        await new Promise((r) => setTimeout(r, gapMs));
        if (before !== generation) break;
      }
      const r = await play(id, rate);
      results.push(r);
      if (r === 'stopped' || r === 'blocked') break;
    }
    return results;
  }

  /** The next voice for words and sentences: called once per session, so sessions alternate. */
  function nextVoice(): void {
    voiceTurn += 1;
  }

  return { play, playSequence, stop, nextVoice };
}

export type Player = ReturnType<typeof createPlayer>;

/** The app-wide player. */
export const player: Player = createPlayer({
  manifest: () => loadManifest(),
  recordMissing: (clipId) => missingClipsRepo.record(clipId),
  createAudio: () => new Audio(),
  events: typeof window === 'undefined' ? new EventTarget() : window,
});
