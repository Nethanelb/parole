/**
 * `pnpm audio:takes --ids it/syllable/ra,it/letter/a/sound [--n 3] [--lang-tag] [--from 4]`
 * Writes take 0 (the clip as it is now) and `n` new takes of each clip's primary recording to
 * tools/audio/takes/<id>/ (git-ignored), for the parents to pick from by ear. Changes nothing
 * in the app: `pnpm audio:pick` does that. `--lang-tag` wraps the text in `<lang xml:lang>` (the
 * HD voice drifts into French or English on tiny words); `--from` numbers new takes from there,
 * so an earlier batch is kept.
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { PACKAGE_DIR } from '@parole/audio-assets';
import { loadLanguage } from '@parole/content';
import { type LanguageCode, requiredClips } from '@parole/core';
import { azureAdapter } from './adapters';
import { readPronunciation } from './clip-ssml';
import { readConfig } from './config';
import { readEnv, redact } from './env';
import { planJobs, voiceLocale } from './generate';
import { trimTrailingSilence } from './mp3';
import { TAKES_DIR, takeFile, withLangTag } from './takes';

const { values } = parseArgs({
  options: {
    lang: { type: 'string', default: 'it' },
    ids: { type: 'string' },
    n: { type: 'string', default: '3' },
    'lang-tag': { type: 'boolean', default: false },
    from: { type: 'string', default: '1' },
  },
});
const env = readEnv();
const config = readConfig();
const region = config.region ?? env.AZURE_SPEECH_REGION;
if (config.vendor !== 'azure' || !env.AZURE_SPEECH_KEY || !region)
  throw new Error('takes need the Azure vendor and AZURE_SPEECH_KEY (tools/audio/.env)');
const adapter = azureAdapter(env.AZURE_SPEECH_KEY, region);
const pack = loadLanguage(values.lang as LanguageCode);
const wanted = new Set((values.ids ?? '').split(',').filter(Boolean));
const jobs = planJobs(requiredClips(pack), pack, config, readPronunciation(pack.lang)).filter(
  (j) => j.primary && wanted.has(j.id),
);
for (const id of wanted) if (!jobs.some((j) => j.id === id)) throw new Error(`${id}: no such clip`);
const root = fileURLToPath(TAKES_DIR);
for (const job of jobs) {
  const out = (n: number) => {
    const p = join(root, takeFile(job.id, n));
    mkdirSync(dirname(p), { recursive: true });
    return p;
  };
  copyFileSync(join(PACKAGE_DIR, job.file), out(0));
  const ssml = values['lang-tag'] ? withLangTag(job.ssml, voiceLocale(job.voice)) : job.ssml;
  const first = Number(values.from);
  for (let n = first; n < first + Number(values.n); n++) {
    try {
      const voice = {
        vendor: adapter.id,
        name: job.voice,
        locale: voiceLocale(job.voice),
        gender: 'female' as const,
      };
      writeFileSync(out(n), trimTrailingSilence(await adapter.synth({ ssml, voice })));
    } catch (e) {
      console.error(
        `${job.id} take ${n}: ${redact(e instanceof Error ? e.message : String(e), env)}`,
      );
    }
  }
  console.log(`${job.id}: take 0 + ${values.n} new`);
}
