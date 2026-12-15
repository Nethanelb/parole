/**
 * `pnpm audio:check` (part of `pnpm check`): every clip a word, sentence, letter or syllable
 * needs at or before the `doubles` stage must be real audio with the right hash; later stages
 * only warn. Also says how many clips still wait for review.
 */
import { readFileSync } from 'node:fs';
import { audioManifestSchema, loadLanguage } from '@parole/content';
import { SUPPORTED_LANGUAGES } from '@parole/core';
import { checkManifest, REQUIRED_UNTIL_STAGE } from './manifest';
import { MANIFEST_PATH, PACKAGE_DIR } from './paths';

const manifest = audioManifestSchema.parse(JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')));
let failed = false;
for (const lang of SUPPORTED_LANGUAGES) {
  const r = checkManifest(manifest, loadLanguage(lang), PACKAGE_DIR);
  for (const w of r.warnings) console.warn(`[${lang}] warning: ${w}`);
  for (const e of r.errors) console.error(`[${lang}] error: ${e}`);
  if (r.errors.length) {
    failed = true;
    console.error(
      `[${lang}] ${r.errors.length} clip(s) needed by the "${REQUIRED_UNTIL_STAGE}" stage are missing: run pnpm audio:generate`,
    );
  }
  console.log(
    `[${lang}] audio v${manifest.version}: ${r.errors.length} missing, ${r.warnings.length} later-stage warnings, ` +
      `${r.pending} pending review, ${r.flagged} flagged.`,
  );
}
if (failed) process.exit(1);
