/**
 * `pnpm content:stages`: writes each word's and sentence's computed curriculum
 * stage into `data/<lang>/words.json` and `sentences.json`, then formats them.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES } from '@parole/core';
import { curriculumStageSchema } from './schema';
import { computeStage } from './stage';

const written: string[] = [];
for (const lang of SUPPORTED_LANGUAGES) {
  const file = (name: string) =>
    fileURLToPath(new URL(`../data/${lang}/${name}.json`, import.meta.url));
  const read = (name: string): unknown => JSON.parse(readFileSync(file(name), 'utf8'));
  const curriculum = curriculumStageSchema.array().parse(read('curriculum'));
  for (const name of ['words', 'sentences']) {
    const items = read(name) as { id: string; text: string; stage: string | null }[];
    let changed = 0;
    for (const item of items) {
      const stage = computeStage(item, curriculum, lang);
      if (stage === null) console.warn(`[${lang}] ${name} "${item.id}": can't be staged`);
      if (item.stage !== stage) changed++;
      item.stage = stage;
    }
    writeFileSync(file(name), `${JSON.stringify(items, null, 2)}\n`);
    written.push(file(name));
    console.log(`[${lang}] ${name}: ${changed} stage(s) updated`);
  }
}
const biome = spawnSync('pnpm', ['exec', 'biome', 'format', '--write', ...written], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
process.exit(biome.status ?? 1);
