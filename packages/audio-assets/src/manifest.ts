/** Where clip files go, and the check that every clip the base pack needs is real audio. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type AudioManifest,
  type ClipEntry,
  type ClipVariant,
  computeStage,
  type LessonPack,
} from '@parole/content';
import {
  clipsFor,
  openSyllables,
  requiredClips,
  SOUND_SPEED_VARIANTS,
  UI_CLIP_KEYS,
} from '@parole/core';

/**
 * `voice` → a short file suffix: `it-IT-IsabellaNeural` → `isabella`.
 * The primary voice has no suffix: `clips/it/word/mano/normal.mp3`.
 */
export function voiceSlug(voice: string): string {
  const parts = voice.split('-');
  const name = parts.length > 2 ? parts.slice(2).join('-') : voice;
  return name
    .replace(/(Multilingual)?Neural$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Clip ids can hold accented letters (`it/word/papà/normal`); file names stay ASCII so git,
 * file systems (NFC vs NFD) and URLs agree: `à` → `_u00e0`.
 */
function asciiPath(id: string): string {
  return id
    .normalize('NFC')
    .replace(/[^\x20-\x7e]/gu, (c) => `_u${(c.codePointAt(0) ?? 0).toString(16).padStart(4, '0')}`)
    .split('/')
    .map(safeSegment)
    .join('/');
}

/** Names Windows keeps for devices: `con.mp3` or a `con/` folder can't exist there (S22b: "con"). */
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/iu;

function safeSegment(segment: string): string {
  return RESERVED.test(segment) ? `${segment}_` : segment;
}

/** The file of a clip, relative to the package (and to the app's `audio/` folder). */
export function clipFile(id: string, altVoice?: string): string {
  const path = asciiPath(id);
  return altVoice ? `clips/${path}.${voiceSlug(altVoice)}.mp3` : `clips/${path}.mp3`;
}

/** The primary entry and its variants. */
export function recordings(entry: ClipEntry): ClipVariant[] {
  const { variants = [], ...primary } = entry;
  return [primary, ...variants];
}

/** The stage at which the stage of the doubles is taught: clips needed by then must exist. */
export const REQUIRED_UNTIL_STAGE = 'doubles';

/**
 * The earliest curriculum stage order at which each clip is needed (0 = always: UI phrases).
 * Word clips (and their syllables) go by the word's stage, sentences by theirs, letters by
 * the stage that teaches them, open syllables by the stage of their spelling.
 */
export function clipStageOrders(pack: LessonPack): Map<string, number> {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const last = Math.max(...pack.curriculum.map((s) => s.order)) + 1;
  const stageOf = (id: string | null | undefined) => (id ? (order.get(id) ?? last) : last);
  const out = new Map<string, number>();
  const need = (id: string, o: number) => out.set(id, Math.min(out.get(id) ?? o, o));
  const c = clipsFor(pack.lang);
  for (const w of pack.words) {
    const o = stageOf(w.stage);
    for (const v of ['normal', 'slow', 'syl'] as const) need(c.word(w.id, v), o);
    for (const s of w.syllables) need(c.syllable(s), o);
  }
  for (const l of pack.letters) {
    const st = pack.curriculum.find((s) => s.letters.includes(l.letter));
    for (const v of l.kind === 'sound' ? SOUND_SPEED_VARIANTS : (['name'] as const))
      need(c.letter(l.letter, v), st ? st.order : last);
    // Syllables said in place of the letter's sound are needed when the letter is.
    for (const syl of l.kind === 'sound' ? (l.bySyllables ?? []) : [])
      need(c.syllable(syl), st ? st.order : last);
  }
  for (const s of openSyllables(pack.letters, pack.language))
    need(c.syllable(s.text), stageOf(computeStage({ text: s.text }, pack.curriculum, pack.lang)));
  for (const s of pack.sentences) need(c.sentence(s.id), stageOf(s.stage));
  // A contrast spelling (S23) is needed with its pair's real word.
  const words = new Map(pack.words.map((w) => [w.id, w]));
  for (const ct of pack.relations.contrasts) {
    const o = Math.min(
      ...ct.words.map((id) => (words.has(id) ? stageOf(words.get(id)?.stage) : last)),
    );
    for (const f of ct.words.filter((id) => !words.has(id)))
      for (const v of ['normal', 'slow'] as const) need(c.form(f, v), o);
  }
  for (const k of UI_CLIP_KEYS) need(c.ui(k), 0);
  return out;
}

export interface ManifestCheck {
  /** Needed at or before `REQUIRED_UNTIL_STAGE` and not real audio: fail. */
  errors: string[];
  /** Needed later and not real audio yet: warn. */
  warnings: string[];
  /** Real clips not reviewed yet (`pending`), counting variants. */
  pending: number;
  flagged: number;
}

/** Checks the manifest against the pack and the files in `dir` (the package folder). */
export function checkManifest(
  manifest: AudioManifest,
  pack: LessonPack,
  dir: string,
): ManifestCheck {
  const stages = clipStageOrders(pack);
  const until =
    pack.curriculum.find((s) => s.id === REQUIRED_UNTIL_STAGE)?.order ?? Number.POSITIVE_INFINITY;
  const result: ManifestCheck = { errors: [], warnings: [], pending: 0, flagged: 0 };
  for (const id of requiredClips(pack)) {
    const entry = manifest.clips[id];
    let problem: string | undefined;
    if (!entry) problem = 'not in the manifest';
    else
      for (const r of recordings(entry)) {
        const path = join(dir, r.file);
        if (r.source === 'placeholder') problem = 'still a silent placeholder';
        else if (!existsSync(path)) problem = `${r.file} is missing`;
        else if (createHash('sha256').update(readFileSync(path)).digest('hex') !== r.sha256)
          problem = `${r.file} has the wrong hash`;
        if (problem) break;
        if (r.review === 'pending') result.pending += 1;
        if (r.review === 'flagged') result.flagged += 1;
      }
    if (!problem) continue;
    const msg = `${id}: ${problem}`;
    if ((stages.get(id) ?? 0) <= until) result.errors.push(msg);
    else result.warnings.push(msg);
  }
  return result;
}
