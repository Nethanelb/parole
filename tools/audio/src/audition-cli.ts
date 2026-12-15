/**
 * `pnpm audio:audition [--mock] [--force] [--all] [--max N] [--voices a,b]`
 * Lists the Italian voices of every vendor with a key in tools/audio/.env (the silent mock
 * when there is none), says the 20 audition items in the chosen ones and writes
 * tools/audio/audition/index.html.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { adaptersFromEnv, type Voice } from './adapters';
import { AUDITION_LOCALE, auditionHtml, pickVoices, runAudition } from './audition';
import { readEnv, redact, TOOL_DIR } from './env';

const { values } = parseArgs({
  options: {
    mock: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
    all: { type: 'boolean', default: false },
    max: { type: 'string' },
    voices: { type: 'string' },
  },
});

const env = readEnv();
const clean = (s: string) => redact(s, env);
const adapters = adaptersFromEnv(env, { mock: values.mock });
if (adapters.length === 1 && adapters[0]?.id === 'mock' && !values.mock)
  console.log('No TTS key in tools/audio/.env: using the silent mock voices (see .env.example).');

const outDir = join(TOOL_DIR, 'audition');
const chosen: Voice[] = [];
for (const a of adapters) {
  let voices: Voice[];
  try {
    voices = await a.listVoices(AUDITION_LOCALE);
  } catch (e) {
    console.error(clean(`${a.id}: ${e instanceof Error ? e.message : String(e)}`));
    continue;
  }
  console.log(`\n${a.id}: ${voices.length} ${AUDITION_LOCALE} voices`);
  for (const v of voices) console.log(`  ${v.name}  ${v.gender}${v.kind ? `  ${v.kind}` : ''}`);
  const picked = pickVoices(voices, {
    ...(values.voices ? { names: values.voices.split(',').map((s) => s.trim()) } : {}),
    max: values.all ? Number.POSITIVE_INFINITY : Number(values.max ?? 4),
  });
  console.log(`  → audition: ${picked.map((v) => v.name).join(', ') || 'none'}`);
  chosen.push(...picked);
}

if (!chosen.length) {
  console.error('No voices to audition.');
  process.exit(1);
}

const columns = await runAudition(new Map(adapters.map((a) => [a.id, a])), chosen, outDir, {
  force: values.force,
  redact: clean,
  log: (s) => console.log(s),
});
const index = join(outDir, 'index.html');
writeFileSync(index, auditionHtml(columns));
writeFileSync(
  join(outDir, 'audition.json'),
  `${JSON.stringify({ voices: columns.map((c) => ({ ...c.voice, dir: c.dir, cells: c.cells })) }, null, 2)}\n`,
);
console.log(`\nOpen ${index}`);
