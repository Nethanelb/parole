/**
 * Letter sounds speed up as she learns them: 75% while a letter is new or shaky, 88% once she
 * gets it right, 100% when it is solid (parents' rule, S18). Progress is read per letter from
 * the letter-sound game's items (`sound:m`). The speed is fixed for a whole session, and the
 * slow button and hints always use the 75% clip.
 */
import type { LetterVariant, SOUND_SPEED_VARIANTS } from './clips';
import type { Progress } from './progress';

/** Right answers (and no recent error) for the 88% clip, then for the 100% clip. */
export const SOUND_MID_OK = 2;
export const SOUND_FAST_OK = 4;

export type SoundSpeed = (typeof SOUND_SPEED_VARIANTS)[number];

export function letterSoundSpeed(progress: Progress, letter: string): SoundSpeed {
  const w = progress.words[`sound:${letter.toLowerCase()}`];
  if (!w || w.koRecent > 0) return 'sound';
  if (w.ok >= SOUND_FAST_OK) return 'sound-fast';
  if (w.ok >= SOUND_MID_OK) return 'sound-mid';
  return 'sound';
}

/**
 * The clip to play for `clipId` at her level: a letter sound (`it/letter/m/sound`) becomes its
 * quicker variant once she knows the letter; any other id, or a slow play, is unchanged.
 */
export function adaptClipId(
  clipId: string,
  progress: Progress,
  opts: { slow?: boolean } = {},
): string {
  if (opts.slow) return clipId;
  const m = /^([a-z]+)\/letter\/([^/]+)\/sound$/.exec(clipId);
  if (!m) return clipId;
  const variant: LetterVariant = letterSoundSpeed(progress, m[2] ?? '');
  return `${m[1]}/letter/${m[2]}/${variant}`;
}
