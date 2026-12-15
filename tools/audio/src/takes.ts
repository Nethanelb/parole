/**
 * Takes: a generative voice (Isabella HD) says a tiny clip differently every time, and some
 * takes are wrong (an added vowel, a soft R). `pnpm audio:takes` makes several takes of chosen
 * clips; the parents pick one by ear; `pnpm audio:pick` puts it in place. The picked clip keeps
 * its `genHash`, so `pnpm audio:generate` keeps it (it only remakes a clip whose SSML or voice
 * changed, or with `--force`).
 */
import { createHash } from 'node:crypto';
import type { AudioManifest } from '@parole/content';
import { mp3DurationMs } from './mp3';

/** Where takes are written (git-ignored): `tools/audio/takes/<clip id>/<n>.mp3`. */
export const TAKES_DIR = new URL('../takes/', import.meta.url);

/** `it/syllable/ra` + 2 → `it/syllable/ra/2.mp3` (take 0 is the clip as it is now). */
export const takeFile = (id: string, n: number) => `${id}/${n}.mp3`;

/**
 * The manifest with `id`'s primary recording replaced by a picked take: new hash and length,
 * reviewed `ok` (the parents chose it), same `genHash` so the generator keeps it, and a new
 * manifest version so the app downloads it.
 */
export function applyPick(manifest: AudioManifest, id: string, bytes: Uint8Array): AudioManifest {
  const entry = manifest.clips[id];
  if (!entry) throw new Error(`${id}: not in the manifest`);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  return {
    ...manifest,
    version: manifest.version + 1,
    clips: {
      ...manifest.clips,
      [id]: { ...entry, sha256, durationMs: mp3DurationMs(bytes), review: 'ok' },
    },
  };
}

/** `it/syllable/ra=2,it/syllable/re=0` → pairs. */
export function parsePicks(arg: string): [string, number][] {
  return arg
    .split(',')
    .filter(Boolean)
    .map((p) => {
      const [id, n] = p.split('=');
      const take = Number(n);
      if (!id || !Number.isInteger(take) || take < 0) throw new Error(`bad pick: ${p}`);
      return [id, take];
    });
}

/** The `<speak>` document with its body inside `<lang xml:lang="it-IT">`, to keep a voice in Italian. */
export function withLangTag(ssml: string, locale: string): string {
  const m = /^(<speak[^>]*>)([\s\S]*)(<\/speak>)$/.exec(ssml);
  if (!m) throw new Error('not one <speak> document');
  return `${m[1]}<lang xml:lang="${locale}">${m[2]}</lang>${m[3]}`;
}
