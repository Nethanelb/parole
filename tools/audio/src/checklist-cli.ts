/** `pnpm audio:checklist`: writes docs/review/recording-checklist-it.md (optional recordings). */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { REQUIRED_UNTIL_STAGE } from '@parole/audio-assets';
import { loadLanguage } from '@parole/content';
import { recordingChecklist } from './recordings';

const pack = loadLanguage('it');
const path = fileURLToPath(
  new URL(`../../../docs/review/recording-checklist-${pack.lang}.md`, import.meta.url),
);
writeFileSync(path, recordingChecklist(pack, REQUIRED_UNTIL_STAGE));
console.log(`Wrote ${path}`);
