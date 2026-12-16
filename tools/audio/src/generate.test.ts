// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { silentMp3 } from '@parole/audio-assets';
import { loadLanguage } from '@parole/content';
import { clip } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { HttpError, type TtsAdapter } from './adapters';
import type { AudioConfig } from './config';
import { alternates, type GenJob, generate, genHash, planJobs, voiceLocale } from './generate';

const pack = loadLanguage('it');
const config: AudioConfig = {
  vendor: 'azure',
  voice: 'it-IT-PalmiraNeural',
  altVoices: ['it-IT-IsabellaNeural'],
  altVoiceKinds: ['word', 'sentence'],
  kindVoice: {},
};
const IDS = [
  clip.word('mano'),
  clip.word('mano', 'slow'),
  clip.sentence('s001'),
  clip.ui('riprova'),
];

let made = 0;
/** A fake vendor: a different silent MP3 per call (one frame longer each time), optionally failing first. */
function fakeAdapter(failFirst: number[] = [], settings = 'fmt') {
  const calls: { voice: string; ssml: string }[] = [];
  const fails = [...failFirst];
  const adapter: TtsAdapter = {
    id: 'azure',
    settings,
    listVoices: async () => [],
    async synth({ ssml, voice }) {
      calls.push({ voice: voice.name, ssml });
      const status = fails.shift();
      if (status) throw new HttpError(`HTTP ${status}`, status);
      made += 1;
      return silentMp3(300 + 36 * made).bytes;
    },
  };
  return { adapter, calls };
}

function dirs() {
  const root = mkdtempSync(join(tmpdir(), 'parole-gen-'));
  return { dir: join(root, 'assets'), humanDir: join(root, 'human') };
}

const noSleep = async () => {};

describe('planJobs', () => {
  it("says a letter's syllables (bySyllables) in letterSyllableVoice, other syllables in kindVoice", () => {
    const split: AudioConfig = {
      ...config,
      voice: 'it-IT-Isabella:DragonHDLatestNeural',
      letterSyllableVoice: 'it-IT-Isabella:DragonHDLatestNeural',
      kindVoice: { word: 'it-IT-PalmiraNeural', syllable: 'it-IT-PalmiraNeural' },
    };
    // "ma" is one of M's syllables; "den" only comes from a word (dente).
    const jobs = planJobs([clip.syllable('ma'), clip.syllable('den')], pack, split);
    expect(jobs.map((j) => [j.id, j.voice])).toEqual([
      ['it/syllable/ma', 'it-IT-Isabella:DragonHDLatestNeural'],
      ['it/syllable/den', 'it-IT-PalmiraNeural'],
    ]);
  });

  it("a pronunciation override can set one clip's voice (a take the parents picked, S19b)", () => {
    const split: AudioConfig = {
      ...config,
      voice: 'it-IT-Isabella:DragonHDLatestNeural',
      letterSyllableVoice: 'it-IT-Isabella:DragonHDLatestNeural',
      kindVoice: { word: 'it-IT-PalmiraNeural', syllable: 'it-IT-PalmiraNeural' },
    };
    const jobs = planJobs([clip.word('mano', 'syl'), clip.syllable('ma')], pack, split, {
      'it/word/mano/syl': { voice: 'it-IT-Isabella:DragonHDLatestNeural' },
      'it/syllable/ma': { ipa: 'ma', voice: 'it-IT-PalmiraNeural' },
    });
    expect(jobs.map((j) => [j.id, j.voice])).toEqual([
      ['it/word/mano/syl', 'it-IT-Isabella:DragonHDLatestNeural'],
      ['it/syllable/ma', 'it-IT-PalmiraNeural'],
    ]);
    // The IPA still applies next to the voice.
    expect(jobs[1]?.ssml).toContain('ph="ma"');
  });

  it('makes a kind in its own primary voice (kindVoice): letters in one, words in another', () => {
    const split: AudioConfig = {
      ...config,
      voice: 'it-IT-Isabella:DragonHDLatestNeural',
      kindVoice: { word: 'it-IT-PalmiraNeural', sentence: 'it-IT-PalmiraNeural' },
    };
    const jobs = planJobs([...IDS, clip.letter('m', 'sound')], pack, split);
    const voiceOf = (file: string) => jobs.find((j) => j.file === file)?.voice;
    expect(voiceOf('clips/it/word/mano/normal.mp3')).toBe('it-IT-PalmiraNeural');
    expect(voiceOf('clips/it/word/mano/normal.isabella.mp3')).toBe('it-IT-IsabellaNeural');
    expect(voiceOf('clips/it/sentence/s001/normal.mp3')).toBe('it-IT-PalmiraNeural');
    expect(voiceOf('clips/it/ui/riprova.mp3')).toBe('it-IT-Isabella:DragonHDLatestNeural');
    expect(voiceOf('clips/it/letter/m/sound.mp3')).toBe('it-IT-Isabella:DragonHDLatestNeural');
  });

  it('makes every clip in the primary voice and words (normal) + sentences in alt voices', () => {
    const jobs = planJobs(IDS, pack, config);
    expect(jobs.map((j) => [j.file, j.voice, j.primary])).toEqual([
      ['clips/it/word/mano/normal.mp3', 'it-IT-PalmiraNeural', true],
      ['clips/it/word/mano/normal.isabella.mp3', 'it-IT-IsabellaNeural', false],
      ['clips/it/word/mano/slow.mp3', 'it-IT-PalmiraNeural', true],
      ['clips/it/sentence/s001/normal.mp3', 'it-IT-PalmiraNeural', true],
      ['clips/it/sentence/s001/normal.isabella.mp3', 'it-IT-IsabellaNeural', false],
      ['clips/it/ui/riprova.mp3', 'it-IT-PalmiraNeural', true],
    ]);
  });

  it('slow and syl word clips, letters and UI stay in the primary voice', () => {
    expect(alternates(clip.word('mano', 'slow'), 'word', config)).toBe(false);
    expect(alternates(clip.word('mano', 'syl'), 'word', config)).toBe(false);
    expect(alternates(clip.letter('m', 'sound'), 'letter', config)).toBe(false);
    expect(alternates(clip.ui('riprova'), 'ui', config)).toBe(false);
    expect(voiceLocale('it-IT-PalmiraNeural')).toBe('it-IT');
  });

  it('the hash changes with the SSML, the voice and the vendor settings', () => {
    const { adapter } = fakeAdapter();
    const job = { ssml: '<speak>a</speak>', voice: 'v' };
    const h = genHash(job, adapter);
    expect(genHash({ ...job, ssml: '<speak>b</speak>' }, adapter)).not.toBe(h);
    expect(genHash({ ...job, voice: 'w' }, adapter)).not.toBe(h);
    expect(genHash(job, fakeAdapter([], 'other').adapter)).not.toBe(h);
    expect(genHash(job, adapter)).toBe(h);
  });
});

describe('generate', () => {
  const jobs = planJobs(IDS, pack, config);

  it('writes every file and a manifest with variants, all pending review', async () => {
    const { adapter, calls } = fakeAdapter();
    const { dir, humanDir } = dirs();
    const { manifest, stats } = await generate({ jobs, adapter, dir, humanDir });
    expect(calls).toHaveLength(6);
    expect(stats).toMatchObject({ synthesised: 6, kept: 0, failed: [] });
    expect(manifest.version).toBe(1);
    const mano = manifest.clips[clip.word('mano')];
    expect(mano).toMatchObject({
      file: 'clips/it/word/mano/normal.mp3',
      source: 'tts',
      voice: 'it-IT-PalmiraNeural',
      review: 'pending',
    });
    expect(mano?.durationMs).toBeGreaterThan(300);
    expect(mano?.variants?.map((v) => [v.file, v.voice])).toEqual([
      ['clips/it/word/mano/normal.isabella.mp3', 'it-IT-IsabellaNeural'],
    ]);
    expect(manifest.clips[clip.word('mano', 'slow')]?.variants).toBeUndefined();
    for (const j of jobs) expect(existsSync(join(dir, j.file)), j.file).toBe(true);
  });

  it('skips unchanged clips, keeps their review and the version', async () => {
    const { adapter } = fakeAdapter();
    const { dir, humanDir } = dirs();
    const first = await generate({ jobs, adapter, dir, humanDir });
    const reviewed = structuredClone(first.manifest);
    const entry = reviewed.clips[clip.ui('riprova')];
    if (entry) entry.review = 'ok';

    const again = fakeAdapter();
    const second = await generate({ jobs, adapter: again.adapter, dir, humanDir, prev: reviewed });
    expect(again.calls).toHaveLength(0);
    expect(second.stats.kept).toBe(6);
    expect(second.manifest).toEqual(reviewed);
  });

  it('regenerates a changed clip as pending and bumps the version', async () => {
    const { adapter } = fakeAdapter();
    const { dir, humanDir } = dirs();
    const first = await generate({ jobs, adapter, dir, humanDir });
    const prev = structuredClone(first.manifest);
    for (const e of Object.values(prev.clips)) e.review = 'ok';
    const changed = jobs.map((j) =>
      j.id === clip.ui('riprova') ? { ...j, ssml: '<speak>Riprova!</speak>' } : j,
    );
    const again = fakeAdapter();
    const { manifest } = await generate({
      jobs: changed,
      adapter: again.adapter,
      dir,
      humanDir,
      prev,
    });
    expect(again.calls).toHaveLength(1);
    expect(manifest.clips[clip.ui('riprova')]?.review).toBe('pending');
    expect(manifest.clips[clip.word('mano')]?.review).toBe('ok');
    expect(manifest.version).toBe(2);
  });

  it('a human recording wins for the primary voice and is approved', async () => {
    const { adapter, calls } = fakeAdapter();
    const { dir, humanDir } = dirs();
    const human = join(humanDir, `${clip.word('mano')}.mp3`);
    mkdirSync(dirname(human), { recursive: true });
    writeFileSync(human, silentMp3(500).bytes);
    const { manifest, stats } = await generate({ jobs, adapter, dir, humanDir });
    expect(stats.human).toBe(1);
    expect(calls).toHaveLength(5); // the Isabella variant is still synthesised
    expect(manifest.clips[clip.word('mano')]).toMatchObject({
      source: 'human',
      voice: 'human',
      review: 'ok',
    });
    expect(readFileSync(join(dir, 'clips/it/word/mano/normal.mp3'))).toEqual(readFileSync(human));
  });

  it('retries 429 and 5xx, and keeps the old clip when a call keeps failing', async () => {
    const { dir, humanDir } = dirs();
    const one = jobs.filter((j) => j.id === clip.ui('riprova'));
    const flaky = fakeAdapter([429, 503]);
    const ok = await generate({ jobs: one, adapter: flaky.adapter, dir, humanDir, sleep: noSleep });
    expect(flaky.calls).toHaveLength(3);
    expect(ok.stats.synthesised).toBe(1);

    const changed: GenJob[] = one.map((j) => ({ ...j, ssml: '<speak>x</speak>' }));
    const broken = fakeAdapter([400]);
    const r = await generate({
      jobs: changed,
      adapter: broken.adapter,
      dir,
      humanDir,
      prev: ok.manifest,
      sleep: noSleep,
    });
    expect(broken.calls).toHaveLength(1); // 400 is not retried
    expect(r.stats.failed).toHaveLength(1);
    expect(r.manifest.clips[clip.ui('riprova')]).toEqual(ok.manifest.clips[clip.ui('riprova')]);
  });

  it('`only` runs some jobs and keeps the rest; `save` gets progress', async () => {
    const { adapter } = fakeAdapter();
    const { dir, humanDir } = dirs();
    const first = await generate({ jobs, adapter, dir, humanDir });
    const again = fakeAdapter();
    const saves: number[] = [];
    const { manifest } = await generate({
      jobs,
      adapter: again.adapter,
      dir,
      humanDir,
      prev: first.manifest,
      force: true,
      only: (j) => j.id === clip.word('mano'),
      save: (m) => saves.push(m.version),
      saveEvery: 1,
    });
    expect(again.calls.map((c) => c.voice)).toEqual([
      'it-IT-PalmiraNeural',
      'it-IT-IsabellaNeural',
    ]);
    expect(saves).toHaveLength(2);
    expect(manifest.clips[clip.ui('riprova')]).toEqual(first.manifest.clips[clip.ui('riprova')]);
  });
});
