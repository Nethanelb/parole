/**
 * `pnpm content:check`: parses and validates every language's base pack.
 * Also checks that the teacher review sheet is up to date.
 * Prints each problem and exits with code 1 if there are any.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES } from '@parole/core';
import { z } from 'zod';
import { isBankWord } from './bank';
import { RAW_CURRICULA, RAW_PACKS } from './load';
import { hasPicture } from './pictures';
import { bankReviewDir, renderBankReview, renderReview, reviewPath } from './review';
import { curriculumFileStageSchema, lessonPackSchema, unitSchema } from './schema';
import { buildCurriculum, unitItems } from './units';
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
  const lists = renderBankReview(p);
  const dir = fileURLToPath(new URL(`../../../${bankReviewDir(lang)}`, import.meta.url));
  const onDisk = existsSync(dir) ? readdirSync(dir).map((f) => `${bankReviewDir(lang)}/${f}`) : [];
  const stale =
    onDisk.length !== lists.size ||
    [...lists].some(([path, text]) => {
      const file = fileURLToPath(new URL(`../../../${path}`, import.meta.url));
      return !existsSync(file) || readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== text;
    });
  if (stale) {
    failed = true;
    console.error(`[${lang}] ${bankReviewDir(lang)}/ is out of date: run pnpm content:review`);
  }
  console.log(
    `[${lang}] OK: ${p.words.length} words, ${p.relations.minimalPairs.length} minimal pairs, ` +
      `${p.relations.rhymeGroups.length} rhyme groups, ${p.relations.doubles.length} doubles, ` +
      `${p.sentences.length} sentences, ${p.letters.length} letters, ${p.units.length} units.`,
  );
  // Counts per unit (the unit a word counts for: its newest) and per kind of game.
  const pictures = p.words.filter(hasPicture).length;
  const pictograms = p.words.filter((w) => w.pictogram !== undefined).length;
  console.log(
    `[${lang}] ${p.words.filter(isBankWord).length} bank words; picture games: ${pictures} ` +
      `picture words (${pictograms} pictograms); reading and spelling games: all ${p.words.length}.`,
  );
  const perUnit = unitItems(p, p.words);
  console.log(
    `[${lang}] words per unit: ${[...perUnit]
      .map(([u, ids]) => `${u} ${ids.filter((id) => !id.includes(':')).length}`)
      .join(', ')}`,
  );
}
if (failed) process.exit(1);
