/** `pnpm content:review`: writes docs/review/word-bank-<lang>.md for each language. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES } from '@parole/core';
import { loadLanguage } from './load';
import { renderReview, reviewPath } from './review';

for (const lang of SUPPORTED_LANGUAGES) {
  const out = fileURLToPath(new URL(`../../../${reviewPath(lang)}`, import.meta.url));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, renderReview(loadLanguage(lang)));
  console.log(`[${lang}] wrote ${reviewPath(lang)}`);
}
