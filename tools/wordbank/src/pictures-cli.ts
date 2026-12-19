/**
 * `pnpm words:pictures`: ARASAAC pictograms for words with no emoji (S22c). Two steps, a person
 * in between (no picture without a parent's ✓):
 *
 * 1. `pnpm words:pictures` searches ARASAAC (Italian keywords) for every word with no emoji and
 *    no decision yet, downloads up to 4 candidates per word into the git-ignored
 *    `tools/wordbank/.cache/pictograms/`, and writes the review page `.cache/review/index.html`
 *    (with its images in `.cache/review/p/`), to publish privately for the parents.
 * 2. `pnpm words:pictures apply "pictograms: mora=8360 sera=- …"` (the page's copied line)
 *    records the decisions in `tools/wordbank/it/pictograms.txt`, copies the picked PNGs to
 *    `packages/picture-assets/it/<id>.png` and rewrites `packages/content/data/it/pictograms.json`.
 *    `apply` with no line just rebuilds both from pictograms.txt (after a hand edit).
 *
 * Then: `pnpm content:review`, `pnpm audio:generate` (pictured words get their `syl` clip).
 * Licence (CC BY-NC-SA, Sergio Palao, Government of Aragón): docs/wordbank-sources.md.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { computeUnits, FUNCTION_WORDS, loadLanguage } from '@parole/content';
import {
  type ArasaacHit,
  candidates,
  type Decision,
  formatDecisions,
  mergePicks,
  parseDecisions,
  parsePickLine,
  pictogramMap,
  pictogramUrl,
  type ReviewWord,
  reviewPage,
} from './pictograms';

const LANG = 'it' as const;
const API = `https://api.arasaac.org/v1/pictograms/${LANG}`;
const root = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const here = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const DECISIONS = here(`${LANG}/pictograms.txt`);
const CACHE = here('.cache');
const SEARCH_CACHE = `${CACHE}/arasaac-search-${LANG}.json`;
const OFFERED = `${CACHE}/pictograms-offered-${LANG}.json`;
const PNG_CACHE = `${CACHE}/pictograms`;
const ASSETS = root(`packages/picture-assets/${LANG}`);
const CONTENT_MAP = root(`packages/content/data/${LANG}/pictograms.json`);

const readText = (p: string) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const readJson = <T>(p: string, fallback: T): T =>
  existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : fallback;

/** ARASAAC's exact-match search, then the looser one; `[]` when neither knows the word. */
async function search(word: string): Promise<ArasaacHit[]> {
  for (const kind of ['bestsearch', 'search']) {
    const res = await fetch(`${API}/${kind}/${encodeURIComponent(word)}`);
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`${kind} ${word}: HTTP ${res.status}`);
    const hits = (await res.json()) as ArasaacHit[];
    if (candidates(word, hits).length > 0) return hits;
  }
  return [];
}

/** Runs `fn` over `items`, `n` at a time (polite to ARASAAC's servers). */
async function pool<T>(items: readonly T[], n: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await fn(items[next++] as T);
  };
  await Promise.all(Array.from({ length: n }, worker));
}

async function searchStep(): Promise<void> {
  const pack = loadLanguage(LANG);
  const decided = parseDecisions(readText(DECISIONS));
  // Function words (mio, la, di…) are never offered: no picture can show them (S22e).
  const todo = pack.words.filter(
    (w) => w.emoji === '' && !decided.has(w.id) && !FUNCTION_WORDS[LANG].has(w.text),
  );
  const cached = readJson<Record<string, ArasaacHit[]>>(SEARCH_CACHE, {});
  mkdirSync(PNG_CACHE, { recursive: true });

  const missing = todo.filter((w) => !(w.text in cached));
  console.log(`[${LANG}] ${todo.length} words without a picture; searching ${missing.length}.`);
  await pool(missing, 6, async (w) => {
    const hits = await search(w.text);
    // Keep only what we read, so the cache stays small.
    cached[w.text] = hits.map(({ _id, keywords, violence, sex }) => ({
      _id,
      keywords: keywords.map(({ keyword, plural }) => ({ keyword, plural })),
      violence,
      sex,
    }));
  });
  writeFileSync(SEARCH_CACHE, JSON.stringify(cached));

  const offered = new Map<string, number[]>();
  for (const w of todo) {
    const ids = candidates(w.text, cached[w.text] ?? []);
    if (ids.length > 0) offered.set(w.id, ids);
  }
  const ids = [...new Set([...offered.values()].flat())];
  await pool(
    ids.filter((id) => !existsSync(`${PNG_CACHE}/${id}.png`)),
    6,
    async (id) => {
      const res = await fetch(pictogramUrl(id));
      if (!res.ok) throw new Error(`pictogram ${id}: HTTP ${res.status}`);
      writeFileSync(`${PNG_CACHE}/${id}.png`, Buffer.from(await res.arrayBuffer()));
    },
  );
  writeFileSync(OFFERED, JSON.stringify(Object.fromEntries(offered)));

  // The review page, grouped by unit like the skim lists, images next to it.
  const label = new Map(pack.units.map((u) => [u.id, u.label]));
  const order = new Map(pack.units.map((u, i) => [u.id, i]));
  const unitOf = (text: string) => computeUnits({ text }, pack.units, LANG).at(-1) ?? '';
  const review: (ReviewWord & { order: number })[] = pack.words
    .filter((w) => offered.has(w.id))
    .map((w) => {
      const unit = unitOf(w.text);
      return {
        word: w.id,
        unit: label.get(unit) ?? unit,
        order: order.get(unit) ?? 99,
        options: offered.get(w.id) ?? [],
      };
    })
    .sort((a, b) => a.order - b.order || a.word.localeCompare(b.word, 'it'));
  // Images go in JSON files of at most 200 (id → data URL), loaded by the page.
  const dir = `${CACHE}/review`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const files: string[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const part = Object.fromEntries(
      ids
        .slice(i, i + 200)
        .map((id) => [
          id,
          `data:image/png;base64,${readFileSync(`${PNG_CACHE}/${id}.png`).toString('base64')}`,
        ]),
    );
    const name = `img-${files.length + 1}.json`;
    writeFileSync(`${dir}/${name}`, JSON.stringify(part));
    files.push(name);
  }
  const today = new Date().toLocaleDateString('en-CA');
  writeFileSync(`${dir}/index.html`, reviewPage(review, today, files));
  console.log(
    `${offered.size} words have candidates (${ids.length} pictograms); ` +
      `${todo.length - offered.size} have none. Review page: ${dir}/index.html`,
  );
}

function applyStep(line: string | undefined): void {
  const old = parseDecisions(readText(DECISIONS));
  let decisions: Map<string, Decision> = old;
  if (line) {
    const offered = new Map(Object.entries(readJson<Record<string, number[]>>(OFFERED, {})));
    decisions = mergePicks(old, parsePickLine(line), offered);
    writeFileSync(DECISIONS, formatDecisions(decisions));
  }
  const pack = loadLanguage(LANG);
  // Function words never keep a picture (S22e): record them as "none".
  const noPicture = pack.words.filter(
    (w) => FUNCTION_WORDS[LANG].has(w.text) && decisions.get(w.id) !== null,
  );
  if (noPicture.length > 0) {
    decisions = new Map(decisions);
    for (const w of noPicture) decisions.set(w.id, null);
    writeFileSync(DECISIONS, formatDecisions(decisions));
    console.log(`[${LANG}] no picture for ${noPicture.length} function words.`);
  }
  const map = pictogramMap(decisions);
  const ids = new Set(pack.words.map((w) => w.id));
  for (const word of Object.keys(map))
    if (!ids.has(word)) throw new Error(`pictograms.txt: "${word}" is not a word of the pack`);

  mkdirSync(ASSETS, { recursive: true });
  const keep = new Set(Object.values(map).map((id) => `${id}.png`));
  for (const file of keep) {
    const dest = `${ASSETS}/${file}`;
    if (existsSync(dest)) continue;
    const src = `${PNG_CACHE}/${file}`;
    if (!existsSync(src))
      throw new Error(`${file} is not in the cache: run \`pnpm words:pictures\``);
    copyFileSync(src, dest);
  }
  for (const file of readdirSync(ASSETS))
    if (file.endsWith('.png') && !keep.has(file)) rmSync(`${ASSETS}/${file}`);
  writeFileSync(CONTENT_MAP, `${JSON.stringify(map, null, 2)}\n`);
  const none = [...decisions.values()].filter((d) => d === null).length;
  console.log(`[${LANG}] ${keep.size} pictograms in use, ${none} words with none.`);
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'apply') applyStep(rest.join(' ').trim() || undefined);
else await searchStep();
