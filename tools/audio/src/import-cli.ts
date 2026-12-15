/**
 * `pnpm audio:import <folder>`: turns phone recordings into `packages/audio-assets/human/<id>.mp3`
 * (silence trimmed, loudness evened out, mono MP3) with ffmpeg, which must be on PATH.
 * File names: see docs/recording-guide.md (`mano.m4a`, `suono-m.m4a`, …). Then run
 * `pnpm audio:generate`: human recordings replace the TTS clip of the primary voice.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { HUMAN_DIR } from '@parole/audio-assets';
import { loadLanguage } from '@parole/content';
import { requiredClips } from '@parole/core';
import { clipIdForName, ffmpegArgs } from './recordings';

const folder = process.argv[2];
if (!folder || !existsSync(folder)) {
  console.error('Usage: pnpm audio:import <folder with recordings>');
  process.exit(1);
}
if (spawnSync('ffmpeg', ['-version']).status !== 0) {
  console.error(
    'ffmpeg is not installed (https://ffmpeg.org/download.html): it is needed to import recordings.',
  );
  process.exit(1);
}

const pack = loadLanguage('it');
const known = new Set(requiredClips(pack));
let ok = 0;
let skipped = 0;
for (const name of readdirSync(folder).filter((f) =>
  /\.(m4a|mp3|wav|aac|ogg|opus|3gp)$/i.test(f),
)) {
  const id = clipIdForName(name, pack.lang);
  if (!id || !known.has(id)) {
    console.warn(`  skipped ${name}: no clip called that (see docs/recording-guide.md)`);
    skipped += 1;
    continue;
  }
  const out = join(HUMAN_DIR, `${id}.mp3`);
  mkdirSync(dirname(out), { recursive: true });
  const r = spawnSync('ffmpeg', ffmpegArgs(resolve(folder, name), out), { encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`  failed ${name}: ${r.stderr.trim()}`);
    skipped += 1;
    continue;
  }
  console.log(`  ${name} → human/${id}.mp3`);
  ok += 1;
}
console.log(`\n${ok} imported, ${skipped} skipped. Now run pnpm audio:generate.`);
