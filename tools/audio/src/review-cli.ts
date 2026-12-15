/**
 * `pnpm audio:review [--port 4310]`: serves the clip review page on this computer only
 * (127.0.0.1). Approve or flag each clip; decisions go straight into
 * packages/audio-assets/manifest.json (commit it afterwards).
 */
import { parseArgs } from 'node:util';
import { MANIFEST_PATH, PACKAGE_DIR } from '@parole/audio-assets';
import { loadLanguage } from '@parole/content';
import type { LanguageCode } from '@parole/core';
import { createReviewServer } from './review';

const { values } = parseArgs({
  options: { port: { type: 'string', default: '4310' }, lang: { type: 'string', default: 'it' } },
});
const server = createReviewServer({
  manifestPath: MANIFEST_PATH,
  dir: PACKAGE_DIR,
  pack: loadLanguage(values.lang as LanguageCode),
});
server.listen(Number(values.port), '127.0.0.1', () => {
  console.log(`Review clips at http://127.0.0.1:${values.port}/ (Ctrl+C to stop)`);
});
