/**
 * `pnpm audio:pick it/syllable/ra=2,it/syllable/re=0`
 * Puts the parents' chosen take (from `pnpm audio:takes`) in place of each clip and updates the
 * manifest (hash, length, review ok). Take 0 is the clip as it was: picking it only marks it ok.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST_PATH, PACKAGE_DIR } from '@parole/audio-assets';
import { audioManifestSchema } from '@parole/content';
import { applyPick, parsePicks, TAKES_DIR, takeFile } from './takes';

const arg = process.argv.slice(2).join(',');
let manifest = audioManifestSchema.parse(JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')));
for (const [id, n] of parsePicks(arg)) {
  const bytes = new Uint8Array(readFileSync(join(fileURLToPath(TAKES_DIR), takeFile(id, n))));
  const entry = manifest.clips[id];
  if (!entry) throw new Error(`${id}: not in the manifest`);
  writeFileSync(join(PACKAGE_DIR, entry.file), bytes);
  manifest = applyPick(manifest, id, bytes);
  console.log(`${id}: take ${n}`);
}
writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
