/** `tools/audio/config.json`: the voices the parents chose (S17). */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const CONFIG_PATH = fileURLToPath(new URL('../config.json', import.meta.url));

/** Clip kinds, from the second part of a clip id (`it/word/mano/normal` → `word`). */
export const CLIP_KINDS = ['word', 'letter', 'syllable', 'sentence', 'ui', 'form'] as const;
export type ClipKind = (typeof CLIP_KINDS)[number];

export const audioConfigSchema = z.object({
  vendor: z.enum(['google', 'azure', 'mock']),
  region: z.string().optional(),
  /** Primary voice: every clip exists in it; UI, hints, praise and letter sounds use only it. */
  voice: z.string().min(1),
  /** Extra voices for `altVoiceKinds`; the player alternates them with the primary voice. */
  altVoices: z.array(z.string().min(1)).default([]),
  altVoiceKinds: z.array(z.enum(CLIP_KINDS)).default([]),
  /**
   * A different primary voice for some kinds (`{ "word": "it-IT-PalmiraNeural" }`): those clips
   * are made in it instead of `voice` (alt voices still alternate with it). Lets letters and
   * syllables move to a voice that rolls its R while words keep their two speakers.
   */
  kindVoice: z.partialRecord(z.enum(CLIP_KINDS), z.string().min(1)).default({}),
  /**
   * The voice of the syllables that stand in for a letter's sound (content's `bySyllables`),
   * when `kindVoice.syllable` gives the other syllables (from words) another voice.
   */
  letterSyllableVoice: z.string().min(1).optional(),
  note: z.string().optional(),
});
export type AudioConfig = z.infer<typeof audioConfigSchema>;

export function readConfig(path = CONFIG_PATH): AudioConfig {
  return audioConfigSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}
