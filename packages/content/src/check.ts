/**
 * `pnpm content:check`: parses and validates every language's base pack.
 * Also checks that the teacher review sheet is up to date.
 * Prints each problem and exits with code 1 if there are any.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES } from '@parole/core';
import { z } from 'zod';
import { RAW_PACKS } from './load';
import { renderReview, reviewPath } from './review';
import { lessonPackSchema } from './schema';
import { formatErrors, validatePack } from './validate';

let failed = false;
for (const lang of SUPPORTED_LANGUAGES) {
  const parsed = lessonPackSchema.safeParse(RAW_PACKS[lang]);
  if (!parsed.success) {
    failed = true;
    console.error(`[${lang}] content has the wrong shape:\n${z.prettifyError(parsed.error)}`);
    continue;
  }
  const errors = validatePack(parsed.data);
  if (errors.length > 0) {
    failed = true;
    console.error(`[${lang}] ${errors.length} content error(s):\n${formatErrors(lang, errors)}`);
    continue;
  }
  const p = parsed.data;
  const sheet = fileURLToPath(new URL(`../../../${reviewPath(lang)}`, import.meta.url));
  let current = '';
  try {
    current = readFileSync(sheet, 'utf8').replace(/\r\n/g, '\n');
  } catch {}
  if (current !== renderReview(p)) {
    failed = true;
    console.error(`[${lang}] ${reviewPath(lang)} is out of date: run pnpm content:review`);
  }
  console.log(
    `[${lang}] OK: ${p.words.length} words, ${p.relations.minimalPairs.length} minimal pairs, ` +
      `${p.relations.rhymeGroups.length} rhyme groups, ${p.relations.doubles.length} doubles, ` +
      `${p.sentences.length} sentences, ${p.letters.length} letters.`,
  );
}
if (failed) process.exit(1);
