/**
 * `pnpm content:check`: parses and validates every language's base pack.
 * Prints each problem and exits with code 1 if there are any.
 */
import { SUPPORTED_LANGUAGES } from '@parole/core';
import { z } from 'zod';
import { RAW_PACKS } from './load';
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
  console.log(
    `[${lang}] OK: ${p.words.length} words, ${p.relations.minimalPairs.length} minimal pairs, ` +
      `${p.relations.rhymeGroups.length} rhyme groups, ${p.relations.doubles.length} doubles, ` +
      `${p.sentences.length} sentences, ${p.letters.length} letters.`,
  );
}
if (failed) process.exit(1);
