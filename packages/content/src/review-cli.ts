/**
 * `pnpm content:review`: writes docs/review/word-bank-<lang>.md (hand-made words) and the
 * per-unit skim lists of the word bank in docs/review/bank-<lang>/ for each language.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES } from '@parole/core';
import { loadLanguage } from './load';
import { bankReviewDir, renderBankReview, renderReview, reviewPath } from './review';

const root = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));

for (const lang of SUPPORTED_LANGUAGES) {
  const pack = loadLanguage(lang);
  const out = root(reviewPath(lang));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, renderReview(pack));
  console.log(`[${lang}] wrote ${reviewPath(lang)}`);

  const dir = root(bankReviewDir(lang));
  rmSync(dir, { recursive: true, force: true });
  const lists = renderBankReview(pack);
  if (lists.size > 0) mkdirSync(dir, { recursive: true });
  for (const [path, text] of lists) writeFileSync(root(path), text);
  console.log(`[${lang}] wrote ${lists.size} skim lists in ${bankReviewDir(lang)}/`);
}
