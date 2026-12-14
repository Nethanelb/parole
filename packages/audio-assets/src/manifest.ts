/** Builds the placeholder manifest: every clip id points at the one shared silent file. */
import type { AudioManifest, ClipEntry } from '@parole/content';

export const SILENCE_FILE = 'clips/_silence.mp3';

/**
 * Keeps the previous version if nothing changed, so a re-run doesn't make phones re-download.
 * Clips that are already real (`tts` or `human`) are kept as they are.
 */
export function placeholderManifest(
  ids: readonly string[],
  silence: { sha256: string; durationMs: number },
  prev?: AudioManifest,
): AudioManifest {
  const placeholder: ClipEntry = {
    file: SILENCE_FILE,
    durationMs: silence.durationMs,
    sha256: silence.sha256,
    source: 'placeholder',
    review: 'pending',
  };
  const clips: Record<string, ClipEntry> = {};
  for (const id of [...ids].sort()) {
    const old = prev?.clips[id];
    clips[id] = old && old.source !== 'placeholder' ? old : placeholder;
  }
  const same = prev !== undefined && JSON.stringify(prev.clips) === JSON.stringify(clips);
  return { version: same ? prev.version : (prev?.version ?? 0) + 1, clips };
}
