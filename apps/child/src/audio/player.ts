/**
 * Plays clips by id from the manifest. There is no speech synthesis here or anywhere in the
 * child app: a missing clip resolves 'missing', is counted in the missing-clips log and fires a
 * `clip-missing` event so the UI can show the word instead.
 */
import type { AudioManifest, ClipEntry, ClipVariant } from '@parole/content';
import { missingClipsRepo } from '../data';
import { logEvent } from '../log';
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
  /**
   * What the element loads for a clip URL: the app passes `cachedSource` (the stored copy as
   * an in-memory blob), so playback never depends on the service worker (S19b).
   */
  source?: (url: string) => Promise<string>;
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
  /** Why the last clip didn't play, for the parents' sound test. */
  let lastFailure: string | undefined;
  /** Blob URLs in use per element, released when the element gets a new source. */
  const blobs = new Map<HTMLAudioElement, string>();

  function element(): HTMLAudioElement {
    if (pool.length < POOL_SIZE) pool.push(deps.createAudio());
    const audio = pool[next % pool.length] as HTMLAudioElement;
    next += 1;
    return audio;
  }

  function missing(clipId: string, why = 'unknown'): PlayResult {
    lastFailure = `${clipId}: ${why}`;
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
    if (!entry) return missing(clipId, 'not in the manifest');
    const href = url(pickRecording(entry, voiceTurn));
    const src = deps.source ? await deps.source(href) : href;
    if (mine !== generation) {
      if (src.startsWith('blob:')) URL.revokeObjectURL(src);
      return 'stopped';
    }

    const audio = element();
    let why = 'unknown';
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
      audio.onerror = () => {
        const e = audio.error;
        why = `media error ${e?.code ?? '?'} ${e?.message ?? ''} (${src.startsWith('blob:') ? 'stored copy' : 'network'})`;
        finish('missing');
      };
      const old = blobs.get(audio);
      if (old && old !== src) URL.revokeObjectURL(old);
      if (src.startsWith('blob:')) blobs.set(audio, src);
      else blobs.delete(audio);
      audio.src = src;
      audio.currentTime = 0;
      // After setting src: a new source resets the rate to defaultPlaybackRate.
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      audio.preservesPitch = true;
      audio.play().catch((error: unknown) => {
        const name = error instanceof DOMException ? error.name : '';
        if (name === 'NotAllowedError') finish('blocked');
        else if (name === 'AbortError') finish('stopped');
        else {
          why = `play() refused: ${name || String(error)}`;
          finish('missing');
        }
      });
    });
    if (result === 'played') lastFailure = undefined;
    return result === 'missing' ? missing(clipId, why) : result;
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

  /** Why the last clip failed, or undefined if the last one played. */
  const failure = (): string | undefined => lastFailure;

  return { play, playSequence, stop, nextVoice, failure };
}

export type Player = ReturnType<typeof createPlayer>;

/** The app-wide player. */
export const player: Player = createPlayer({
  manifest: () => loadManifest(),
  recordMissing: (clipId) => {
    // Set just before this call: why the clip failed (S19c event log).
    logEvent('audio-fail', { clip: clipId, why: player.failure() });
    return missingClipsRepo.record(clipId);
  },
  createAudio: () => new Audio(),
  events: typeof window === 'undefined' ? new EventTarget() : window,
  source: cachedSource,
});

/**
 * The stored copy of a clip as an in-memory blob URL, else the URL itself. Rule (S19b): play
 * from the copy the download put in the audio cache, so offline sound doesn't depend on the
 * service worker answering the media element. Her phone had all 866 clips stored and still no
 * sound offline: Android Chrome's media requests didn't match the stored copies (GitHub Pages
 * sends `Vary: Accept-Encoding`), so `ignoreVary`.
 */
export async function cachedSource(href: string): Promise<string> {
  try {
    if (typeof caches === 'undefined') return href;
    const res = await caches.match(href, { ignoreVary: true });
    if (!res?.ok) return href;
    const blob = new Blob([await res.arrayBuffer()], { type: 'audio/mpeg' });
    return URL.createObjectURL(blob);
  } catch {
    return href;
  }
}
