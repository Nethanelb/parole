/**
 * `pnpm audio:placeholders`: writes `clips/_silence.mp3` and a manifest in which every clip
 * the base packs need points at that one silent file (`source: 'placeholder'`).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { audioManifestSchema, loadLanguage } from '@parole/content';
import { requiredClips, SUPPORTED_LANGUAGES } from '@parole/core';
import { placeholderManifest, SILENCE_FILE } from './manifest';
import { MANIFEST_PATH, PACKAGE_DIR } from './paths';
import { silentMp3 } from './silence';

const { bytes, durationMs } = silentMp3();
writeFileSync(join(PACKAGE_DIR, SILENCE_FILE), bytes);
const sha256 = createHash('sha256').update(bytes).digest('hex');

const ids = SUPPORTED_LANGUAGES.flatMap((lang) => requiredClips(loadLanguage(lang)));
const prev = existsSync(MANIFEST_PATH)
  ? audioManifestSchema.parse(JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')))
  : undefined;
const manifest = placeholderManifest(ids, { sha256, durationMs }, prev);
writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(
  `manifest v${manifest.version}: ${Object.keys(manifest.clips).length} clips → ${SILENCE_FILE} (${bytes.length} bytes, ${durationMs} ms)`,
);
