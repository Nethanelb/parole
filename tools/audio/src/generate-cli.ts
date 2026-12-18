/**
 * `pnpm audio:generate [--lang it] [--only <id prefix>] [--force] [--dry-run] [--concurrency N]`
 * Makes every clip of the base pack in the voices of tools/audio/config.json and rewrites
 * packages/audio-assets/manifest.json. Unchanged clips are skipped, so re-runs are cheap.
 */
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { CLIPS_DIR, HUMAN_DIR, MANIFEST_PATH, PACKAGE_DIR, recordings } from '@parole/audio-assets';
import { type AudioManifest, audioManifestSchema, loadLanguage } from '@parole/content';
import { type LanguageCode, requiredClips } from '@parole/core';
import { azureAdapter, googleAdapter, mockAdapter, type TtsAdapter } from './adapters';
import { readPronunciation } from './clip-ssml';
import { readConfig } from './config';
import { readEnv, redact } from './env';
import { generate, planJobs } from './generate';

const { values } = parseArgs({
  options: {
    lang: { type: 'string', default: 'it' },
    only: { type: 'string' },
    force: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    concurrency: { type: 'string', default: '4' },
  },
});

const env = readEnv();
const clean = (s: string) => redact(s, env);
const config = readConfig();
const pack = loadLanguage(values.lang as LanguageCode);
const jobs = planJobs(requiredClips(pack), pack, config, readPronunciation(pack.lang));
const only = values.only;
const chosen = only ? jobs.filter((j) => j.id.startsWith(only)) : jobs;
const chars = chosen.reduce((n, j) => n + j.ssml.length, 0);
console.log(
  `${new Set(jobs.map((j) => j.id)).size} clips, ${jobs.length} files (${config.voice}` +
    `${config.altVoices.length ? ` + ${config.altVoices.join(', ')} for ${config.altVoiceKinds.join(', ')}` : ''}); ` +
    `${chosen.length} in scope, ~${chars} SSML characters at most.`,
);
if (values['dry-run']) process.exit(0);

function adapterFor(): TtsAdapter {
  if (config.vendor === 'mock') return mockAdapter();
  if (config.vendor === 'google') {
    if (!env.GOOGLE_TTS_API_KEY)
      throw new Error('GOOGLE_TTS_API_KEY is not set in tools/audio/.env');
    return googleAdapter(env.GOOGLE_TTS_API_KEY);
  }
  const region = config.region ?? env.AZURE_SPEECH_REGION;
  if (!env.AZURE_SPEECH_KEY || !region)
    throw new Error('AZURE_SPEECH_KEY / region missing (tools/audio/.env, config.json)');
  return azureAdapter(env.AZURE_SPEECH_KEY, region);
}

const save = (m: AudioManifest) => writeFileSync(MANIFEST_PATH, `${JSON.stringify(m, null, 2)}\n`);
const prev = audioManifestSchema.parse(JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')));
const { manifest, stats } = await generate({
  jobs,
  adapter: adapterFor(),
  dir: PACKAGE_DIR,
  humanDir: HUMAN_DIR,
  prev,
  force: values.force,
  ...(only ? { only: (j) => j.id.startsWith(only) } : {}),
  concurrency: Number(values.concurrency),
  save,
  log: (s) => console.log(s),
});
save(manifest);

// Files no entry points at any more (old clips, the S09 silent placeholder) are removed.
const used = new Set(
  Object.values(manifest.clips).flatMap((e) => recordings(e).map((r) => r.file)),
);
const walk = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)],
  );
let removed = 0;
for (const f of walk(CLIPS_DIR)) {
  const rel = relative(PACKAGE_DIR, f).replaceAll('\\', '/');
  if (!used.has(rel) && !rel.endsWith('.gitkeep')) {
    rmSync(f);
    removed += 1;
  }
}

const all = Object.values(manifest.clips).flatMap(recordings);
const bytes = [...new Set(all.map((r) => r.file))].reduce(
  (n, f) => n + readFileSync(join(PACKAGE_DIR, f)).length,
  0,
);
console.log(
  `\nmanifest v${manifest.version}: ${stats.synthesised} synthesised, ${stats.kept} unchanged, ` +
    `${stats.human} human, ${stats.failed.length} failed, ${removed} old files removed.`,
);
console.log(
  `Audio total: ${(bytes / 1024 / 1024).toFixed(1)} MB in ${all.length} files (parents agreed up to about 90 MB, S22b). ` +
    `${all.filter((r) => r.review === 'pending').length} pending review.`,
);
for (const o of stats.odd) console.warn(`  check: ${o.file} is ${o.durationMs} ms`);
for (const f of stats.failed) console.error(clean(`  failed: ${f.file}: ${f.error}`));
if (stats.failed.length) process.exit(1);
