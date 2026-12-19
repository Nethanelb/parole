/**
 * Plays a round's clips for the runner and the demo: one clip, a sequence, or a `follow`
 * sequence said clip by clip while the view lights up what is being said (S22f).
 */
import type { ClipRef, ClipResult, PlayClip, PlayOptions, PlaySequence } from '../types';

/** One result for a whole sequence: missing if any clip was, else the last one's. */
export function sequenceResult(results: readonly ClipResult[]): ClipResult {
  return results.includes('missing') ? 'missing' : (results.at(-1) ?? 'played');
}

export interface PlayDeps {
  playClip: PlayClip;
  playSequence: PlaySequence;
  /** A `follow` sequence: which clip is being said (undefined when it ends). */
  onSaying?: (index: number | undefined) => void;
  /** True once something else has started playing: a `follow` sequence stops between clips. */
  cancelled?: () => boolean;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function playRef(
  ref: ClipRef,
  deps: PlayDeps,
  opts: PlayOptions = {},
): Promise<ClipResult> {
  if (typeof ref === 'string') return deps.playClip(ref, opts);
  if (!ref.follow) return sequenceResult(await deps.playSequence(ref.ids, ref.gapMs, opts));
  const results: ClipResult[] = [];
  try {
    for (const [i, id] of ref.ids.entries()) {
      if (i > 0 && ref.gapMs > 0) await wait(ref.gapMs);
      if (deps.cancelled?.()) return 'stopped';
      deps.onSaying?.(i);
      const r = await deps.playClip(id, opts);
      results.push(r);
      if (r === 'stopped' || r === 'blocked') break;
    }
  } finally {
    if (!deps.cancelled?.()) deps.onSaying?.(undefined);
  }
  return sequenceResult(results);
}

/** `playSequence` built from `playClip`, for callers (tests) without a player. */
export function sequenceOf(playClip: PlayClip): PlaySequence {
  return async (ids, gapMs, opts) => {
    const results: ClipResult[] = [];
    for (const [i, id] of ids.entries()) {
      if (i > 0 && gapMs > 0) await wait(gapMs);
      const r = await playClip(id, opts);
      results.push(r);
      if (r === 'stopped' || r === 'blocked') break;
    }
    return results;
  };
}
