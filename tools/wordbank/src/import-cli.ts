/**
 * `pnpm words:import`: builds `packages/content/data/<lang>/words-bank.json` from the candidate
 * lists in `tools/wordbank/<lang>/` and writes the import report for the parents
 * (`docs/review/word-bank-import-<lang>.md`: words dropped, and splits a person must settle).
 * Run it again after any change to the lists (a word flagged by the parents goes in deny.txt).
 * Then run `pnpm content:review` and `pnpm audio:generate`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadCurriculum, type Word } from '@parole/content';
import { parseList, parsePictures, parseSyllables } from './filters';
import { importWords } from './import';
import { formatBank, renderImportReport } from './report';

const LANG = 'it';
/** Batch 1 (S22b): about 1,000 words in all, the thin units complete. Raise for the next batch. */
const MAX_PER_UNIT = 45;
const root = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const here = (p: string) => fileURLToPath(new URL(`../${LANG}/${p}`, import.meta.url));
const read = (p: string) => {
  try {
    return readFileSync(p, 'utf8');
  } catch {
    return '';
  }
};

const words = JSON.parse(read(root(`packages/content/data/${LANG}/words.json`))) as Word[];
const language = JSON.parse(read(root(`packages/content/data/${LANG}/language.json`)));
const { curriculum, units } = loadCurriculum(LANG);
const candidates = parseList(read(here('candidates.txt')));

const result = importWords({
  candidates,
  pack: { curriculum, units, language, words },
  deny: new Set(parseList(read(here('deny.txt')))),
  syllables: parseSyllables(read(here('syllables.txt'))),
  pictures: parsePictures(read(here('pictures.txt'))),
  rare: new Set(parseList(read(here('rare.txt')))),
  maxPerUnit: MAX_PER_UNIT,
});

writeFileSync(root(`packages/content/data/${LANG}/words-bank.json`), formatBank(result.words));
writeFileSync(
  root(`docs/review/word-bank-import-${LANG}.md`),
  renderImportReport(LANG, result, units),
);

const total = words.length + result.words.length;
console.log(
  `[${LANG}] ${result.words.length} bank words (+ ${words.length} hand-made = ${total}), ` +
    `${result.words.filter((w) => w.emoji).length} with a picture; ` +
    `${result.later.length} wait for the next batch, ${result.dropped.length} dropped, ` +
    `${result.unsure.length} need their syllables settled.`,
);
for (const [unit, n] of result.perUnit) console.log(`  ${unit.padEnd(10)} ${n}`);
