/**
 * `pnpm audio:generate`: real audio for every clip the pack needs.
 * A human recording in `human/<id>.mp3` wins; otherwise the clip is synthesised in the primary
 * voice, and words (normal) and sentences also in each alt voice. A clip whose hash of
 * (SSML, voice, vendor settings) hasn't changed is not synthesised again.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { clipFile } from '@parole/audio-assets';
import type { AudioManifest, ClipEntry, ClipVariant, LessonPack } from '@parole/content';
import { clipsFor } from '@parole/core';
import { HttpError, type TtsAdapter, type Voice } from './adapters';
import { autoIpaIds, clipSource, type Pronunciation } from './clip-ssml';
import type { AudioConfig, ClipKind } from './config';
import { mp3DurationMs, trimTrailingSilence } from './mp3';

/** Bump to regenerate everything after a change the hash can't see. */
export const GEN_VERSION = 2; // 2: trailing silence trimmed

export interface GenJob {
  id: string;
  kind: ClipKind;
  label: string;
  ssml: string;
  voice: string;
  /** Path relative to the audio-assets package. */
  file: string;
  primary: boolean;
}

/** `it-IT-PalmiraNeural` → `it-IT`. */
export function voiceLocale(voice: string): string {
  return voice.split('-').slice(0, 2).join('-');
}

/**
 * Do this clip's kind and variant alternate voices? Word clips only in their `normal` variant:
 * `slow` and `syl` are teaching aids, like hints, so they stay in the primary voice.
 */
export function alternates(id: string, kind: ClipKind, config: AudioConfig): boolean {
  if (!config.altVoiceKinds.includes(kind)) return false;
  return kind !== 'word' || id.endsWith('/normal');
}

/**
 * The primary voice of a clip: `letterSyllableVoice` for a letter's syllables (`bySyllables`),
 * else `kindVoice` for its kind, else `voice`.
 */
export function primaryVoice(
  kind: ClipKind,
  config: AudioConfig,
  isLetterSyllable = false,
): string {
  if (kind === 'syllable' && isLetterSyllable && config.letterSyllableVoice)
    return config.letterSyllableVoice;
  return config.kindVoice[kind] ?? config.voice;
}

/** Every syllable a letter is said by (content's `bySyllables`), as clip ids. */
function letterSyllableIds(pack: LessonPack): Set<string> {
  const c = clipsFor(pack.lang);
  return new Set(pack.letters.flatMap((l) => (l.bySyllables ?? []).map((s) => c.syllable(s))));
}

/** Every file to make: one per clip in its kind's primary voice, plus alt-voice variants. */
export function planJobs(
  ids: readonly string[],
  pack: LessonPack,
  config: AudioConfig,
  overrides: Pronunciation = {},
): GenJob[] {
  const locale = voiceLocale(config.voice);
  const letterSyllables = letterSyllableIds(pack);
  const autoIpa = autoIpaIds(pack);
  const jobs: GenJob[] = [];
  for (const id of ids) {
    const src = clipSource(id, pack, overrides, locale, autoIpa);
    const base = { id, kind: src.kind, label: src.label, ssml: src.ssml };
    jobs.push({
      ...base,
      voice: overrides[id]?.voice ?? primaryVoice(src.kind, config, letterSyllables.has(id)),
      file: clipFile(id),
      primary: true,
    });
    if (alternates(id, src.kind, config))
      for (const alt of config.altVoices)
        jobs.push({ ...base, voice: alt, file: clipFile(id, alt), primary: false });
  }
  return jobs;
}

export function genHash(job: Pick<GenJob, 'ssml' | 'voice'>, adapter: TtsAdapter): string {
  return createHash('sha256')
    .update(JSON.stringify([GEN_VERSION, adapter.id, adapter.settings ?? '', job.voice, job.ssml]))
    .digest('hex');
}

export const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

export interface GenerateOptions {
  jobs: readonly GenJob[];
  adapter: TtsAdapter;
  /** The audio-assets package folder (clips are written under it). */
  dir: string;
  /** Where human recordings live (`<humanDir>/<id>.mp3`). */
  humanDir: string;
  prev?: AudioManifest;
  /** Synthesise even when the hash is unchanged. */
  force?: boolean;
  /** Only these jobs run; the others keep their previous entry (e.g. `--only it/word/mano`). */
  only?: (job: GenJob) => boolean;
  concurrency?: number;
  /** Called with the manifest so far every `saveEvery` finished files (keeps an interrupted run). */
  save?: (m: AudioManifest) => void;
  saveEvery?: number;
  log?: (s: string) => void;
  /** Waits between retries (tests pass a no-op). */
  sleep?: (ms: number) => Promise<void>;
  /** Builds a Voice for the adapter from a name. */
  voiceOf?: (name: string) => Voice;
}

export interface GenerateStats {
  synthesised: number;
  kept: number;
  human: number;
  failed: { file: string; error: string }[];
  /** Suspiciously short or long clips, for the reviewer. */
  odd: { file: string; durationMs: number }[];
}

const MAX_TRIES = 6;

async function synthWithRetry(
  adapter: TtsAdapter,
  job: GenJob,
  voice: Voice,
  sleep: (ms: number) => Promise<void>,
): Promise<Uint8Array> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await adapter.synth({ ssml: job.ssml, voice });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 0;
      const retry = status === 429 || status >= 500 || status === 0;
      if (!retry || attempt >= MAX_TRIES) throw e;
      await sleep(Math.min(30_000, 1000 * 2 ** attempt));
    }
  }
}

/** Assembles entries: primary + variants in plan order; ids without a primary keep `prev`. */
function assemble(
  jobs: readonly GenJob[],
  done: ReadonlyMap<string, ClipVariant>,
  prev: AudioManifest | undefined,
): Record<string, ClipEntry> {
  const clips: Record<string, ClipEntry> = {};
  const ids = [...new Set(jobs.map((j) => j.id))].sort();
  for (const id of ids) {
    const mine = jobs.filter((j) => j.id === id);
    const primary = done.get(mine.find((j) => j.primary)?.file ?? '');
    const old = prev?.clips[id];
    if (!primary) {
      if (old) clips[id] = old;
      continue;
    }
    const variants = mine
      .filter((j) => !j.primary)
      .map((j) => done.get(j.file) ?? old?.variants?.find((v) => v.file === j.file))
      .filter((v): v is ClipVariant => v !== undefined);
    clips[id] = variants.length ? { ...primary, variants } : { ...primary };
  }
  return clips;
}

/** What phones must download again when it changes: every file and its hash. */
function fileSet(clips: Record<string, ClipEntry>): string {
  return JSON.stringify(
    Object.entries(clips).map(([id, e]) => [
      id,
      e.file,
      e.sha256,
      (e.variants ?? []).map((v) => [v.file, v.sha256]),
    ]),
  );
}

export function buildManifest(
  clips: Record<string, ClipEntry>,
  prev: AudioManifest | undefined,
): AudioManifest {
  const same = prev !== undefined && fileSet(prev.clips) === fileSet(clips);
  return { version: same ? prev.version : (prev?.version ?? 0) + 1, clips };
}

function previous(prev: AudioManifest | undefined, job: GenJob): ClipVariant | undefined {
  const e = prev?.clips[job.id];
  if (!e) return undefined;
  if (job.primary) {
    const { variants: _, ...primary } = e;
    return primary;
  }
  return e.variants?.find((v) => v.file === job.file);
}

export async function generate(opts: GenerateOptions): Promise<{
  manifest: AudioManifest;
  stats: GenerateStats;
}> {
  const { adapter, dir, prev, jobs } = opts;
  const log = opts.log ?? (() => {});
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const voiceOf =
    opts.voiceOf ??
    ((name: string): Voice => ({
      vendor: adapter.id,
      name,
      locale: voiceLocale(name),
      gender: 'female',
    }));
  const stats: GenerateStats = { synthesised: 0, kept: 0, human: 0, failed: [], odd: [] };
  const done = new Map<string, ClipVariant>();
  let sinceSave = 0;

  const write = (file: string, bytes: Uint8Array) => {
    const path = join(dir, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  };

  const one = async (job: GenJob) => {
    const old = previous(prev, job);
    if (opts.only && !opts.only(job)) {
      if (old) done.set(job.file, old);
      return;
    }
    const human = job.primary ? join(opts.humanDir, `${job.id}.mp3`) : undefined;
    if (human && existsSync(human)) {
      const bytes = new Uint8Array(readFileSync(human));
      const hash = `human:${sha256(bytes)}`;
      if (old?.genHash === hash && existsSync(join(dir, job.file))) done.set(job.file, old);
      else {
        write(job.file, bytes);
        done.set(job.file, {
          file: job.file,
          durationMs: mp3DurationMs(bytes),
          sha256: sha256(bytes),
          source: 'human',
          voice: 'human',
          review: 'ok',
          genHash: hash,
        });
      }
      stats.human += 1;
      return;
    }
    const hash = genHash(job, adapter);
    const path = join(dir, job.file);
    if (
      !opts.force &&
      old?.genHash === hash &&
      existsSync(path) &&
      sha256(new Uint8Array(readFileSync(path))) === old.sha256
    ) {
      done.set(job.file, old);
      stats.kept += 1;
      return;
    }
    try {
      const bytes = trimTrailingSilence(
        await synthWithRetry(adapter, job, voiceOf(job.voice), sleep),
      );
      const durationMs = mp3DurationMs(bytes);
      write(job.file, bytes);
      done.set(job.file, {
        file: job.file,
        durationMs,
        sha256: sha256(bytes),
        source: 'tts',
        voice: job.voice,
        review: 'pending',
        genHash: hash,
      });
      stats.synthesised += 1;
      if (durationMs < 250 || durationMs > 6000) stats.odd.push({ file: job.file, durationMs });
      log(`  ${job.file} (${durationMs} ms)`);
    } catch (e) {
      stats.failed.push({ file: job.file, error: e instanceof Error ? e.message : String(e) });
      // Keep whatever was there before, so a failed run never loses a clip.
      if (old && existsSync(path)) done.set(job.file, old);
    }
    sinceSave += 1;
    if (opts.save && sinceSave >= (opts.saveEvery ?? 25)) {
      sinceSave = 0;
      opts.save(buildManifest(assemble(jobs, done, prev), prev));
    }
  };

  const queue = [...jobs];
  const workers = Array.from({ length: Math.max(1, opts.concurrency ?? 4) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await one(job);
  });
  await Promise.all(workers);

  const manifest = buildManifest(assemble(jobs, done, prev), prev);
  return { manifest, stats };
}
