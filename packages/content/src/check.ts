/**
 * `pnpm content:check`: parses and validates every language's base pack.
 * Also checks that the teacher review sheet is up to date.
 * Prints each problem and exits with code 1 if there are any.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES } from '@parole/core';
import { z } from 'zod';
import { RAW_CURRICULA, RAW_PACKS } from './load';
import { renderReview, reviewPath } from './review';
import { curriculumFileStageSchema, lessonPackSchema, unitSchema } from './schema';
import { buildCurriculum } from './units';
import { formatErrors, validateCurriculumFiles, validatePack } from './validate';

let failed = false;
for (const lang of SUPPORTED_LANGUAGES) {
  const stages = curriculumFileStageSchema.array().safeParse(RAW_CURRICULA[lang].curriculum);
  const units = unitSchema.array().safeParse(RAW_CURRICULA[lang].units);
  if (!stages.success || !units.success) {
    failed = true;
    const error = !stages.success ? stages.error : units.success ? undefined : units.error;
    console.error(`[${lang}] curriculum or units have the wrong shape:`);
    if (error) console.error(z.prettifyError(error));
    continue;
  }
  const fileErrors = validateCurriculumFiles(stages.data, units.data);
  if (fileErrors.length > 0) {
    failed = true;
    console.error(`[${lang}] curriculum error(s):\n${formatErrors(lang, fileErrors)}`);
    continue;
  }
  const parsed = lessonPackSchema.safeParse({
    ...RAW_PACKS[lang],
    ...buildCurriculum(stages.data, units.data),
  });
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
      `${p.sentences.length} sentences, ${p.letters.length} letters, ${p.units.length} units.`,
  );
}
if (failed) process.exit(1);
