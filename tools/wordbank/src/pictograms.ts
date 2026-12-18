/**
 * ARASAAC pictograms for words with no fitting emoji (S22c). Pure helpers for
 * `pnpm words:pictures`: which search hits are candidates, the parents' decisions file and
 * the review page. Licence and credit: docs/wordbank-sources.md.
 */
import { parseList } from './filters';

/** The fields of an ARASAAC search hit that we read. */
export interface ArasaacHit {
  _id: number;
  keywords: { keyword: string; plural?: string }[];
  violence?: boolean;
  sex?: boolean;
}

/** Most candidates shown for one word (rules table, 2026-12-18). */
export const MAX_CANDIDATES = 4;

/** Where a pictogram PNG is downloaded from (300 px: the smallest size ARASAAC serves). */
export const pictogramUrl = (id: number): string =>
  `https://static.arasaac.org/pictograms/${id}/${id}_300.png`;

const norm = (s: string) => s.trim().toLowerCase().normalize('NFC');

/**
 * The hits that name the word itself (a keyword or its plural is exactly the word), without
 * violence or sex flags, each id once, best first, at most `MAX_CANDIDATES`. A loose search hit
 * ("amare" for "ama") is never offered: the picture must show the word.
 */
export function candidates(word: string, hits: readonly ArasaacHit[]): number[] {
  const w = norm(word);
  const out: number[] = [];
  for (const h of hits) {
    if (h.violence || h.sex) continue;
    const names = h.keywords.some((k) => norm(k.keyword) === w || norm(k.plural ?? '') === w);
    if (names && !out.includes(h._id)) out.push(h._id);
    if (out.length === MAX_CANDIDATES) break;
  }
  return out;
}

/** A parent's decision for a word: an ARASAAC id, or `null` for "no picture fits". */
export type Decision = number | null;

/** `word id` / `word -` lines (the picked pictograms and the words with none). */
export function parseDecisions(source: string): Map<string, Decision> {
  const out = new Map<string, Decision>();
  for (const line of parseList(source)) {
    const [word, pick] = line.split(/\s+/);
    if (!word || !pick) continue;
    if (pick === '-') out.set(word, null);
    else if (/^\d+$/.test(pick)) out.set(word, Number(pick));
    else throw new Error(`pictograms.txt: bad line "${line}"`);
  }
  return out;
}

const HEADER = [
  '# Pictograms picked by the parents (S22c), written by `pnpm words:pictures apply`.',
  '# `word id` = ARASAAC pictogram id (CC BY-NC-SA, Sergio Palao, Government of Aragón);',
  '# `word -` = no pictogram fits (never offered again). Edit by hand, then run',
  '# `pnpm words:pictures apply` to rebuild packages/content/data/it/pictograms.json.',
];

export function formatDecisions(decisions: ReadonlyMap<string, Decision>): string {
  const lines = [...decisions]
    .sort(([a], [b]) => a.localeCompare(b, 'it'))
    .map(([word, pick]) => `${word} ${pick ?? '-'}`);
  return [...HEADER, ...lines, ''].join('\n');
}

/**
 * The line the review page copies: `pictograms: mora=8360 sera=- …`. Throws on anything else,
 * so a mangled paste never writes half a file.
 */
export function parsePickLine(line: string): Map<string, Decision> {
  const body = line.trim().replace(/^pictograms:\s*/, '');
  const out = new Map<string, Decision>();
  for (const part of body.split(/\s+/).filter(Boolean)) {
    const m = /^([^=\s]+)=(\d+|-)$/u.exec(part);
    if (!m?.[1] || !m[2]) throw new Error(`bad pick "${part}"`);
    out.set(m[1], m[2] === '-' ? null : Number(m[2]));
  }
  return out;
}

/**
 * Applies new picks: every picked id must be one of that word's candidates and used by one
 * word only (a picture is used once, as an emoji is). Returns the merged decisions.
 */
export function mergePicks(
  old: ReadonlyMap<string, Decision>,
  picks: ReadonlyMap<string, Decision>,
  offered: ReadonlyMap<string, readonly number[]>,
): Map<string, Decision> {
  const out = new Map(old);
  for (const [word, pick] of picks) {
    if (pick !== null && !offered.get(word)?.includes(pick))
      throw new Error(`${word}: ${pick} was not one of its candidates`);
    out.set(word, pick);
  }
  const owner = new Map<number, string>();
  for (const [word, pick] of out) {
    if (pick === null) continue;
    const other = owner.get(pick);
    if (other) throw new Error(`pictogram ${pick} picked for both "${other}" and "${word}"`);
    owner.set(pick, word);
  }
  return out;
}

/** The content map (`pictograms.json`): word id → ARASAAC id, picked ones only, sorted. */
export function pictogramMap(decisions: ReadonlyMap<string, Decision>): Record<string, number> {
  return Object.fromEntries(
    [...decisions]
      .filter((e): e is [string, number] => e[1] !== null)
      .sort(([a], [b]) => a.localeCompare(b, 'it')),
  );
}

export interface ReviewWord {
  word: string;
  /** Unit label, to group the page like the skim lists. */
  unit: string;
  /** Candidates (ARASAAC ids). */
  options: number[];
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

/**
 * The parents' review page: per word its candidates; tap the one that shows the word, or
 * "nessuna". "Copia" copies one `pictograms:` line to paste to Claude. Words left untouched
 * are not in the line (they come back next time). The images come from `imageFiles`, JSON files
 * next to the page (id → data URL), so the page publishes as a handful of files.
 */
export function reviewPage(
  words: readonly ReviewWord[],
  date: string,
  imageFiles: readonly string[],
): string {
  const groups = new Map<string, ReviewWord[]>();
  for (const w of words) groups.set(w.unit, [...(groups.get(w.unit) ?? []), w]);
  const sections = [...groups]
    .map(
      ([unit, ws]) =>
        `<h2>${esc(unit)}</h2>\n${ws
          .map(
            (w) =>
              `<fieldset data-word="${esc(w.word)}"><legend>${esc(w.word)}</legend>${w.options
                .map(
                  (o) =>
                    `<label><input type="radio" name="${esc(w.word)}" value="${o}"><img data-id="${o}" alt="pittogramma ${o}" width="120" height="120"></label>`,
                )
                .join(
                  '',
                )}<label class="none"><input type="radio" name="${esc(w.word)}" value="-">nessuna</label></fieldset>`,
          )
          .join('\n')}`,
    )
    .join('\n');
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Parole: pittogrammi da scegliere</title>
<meta name="claude:search" content="A picking sheet for a children's reading app: each Italian word shows up to four ARASAAC pictograms, and the reader taps the one that shows the word, or none. A Copy button gives one line with every choice. Like a photo-selection contact sheet.">
<meta name="color-scheme" content="light">
<style>
  body { font-family: system-ui, sans-serif; background: #fff8e7; color: #222; margin: 0 auto; max-width: 960px; padding: 16px 16px 120px; line-height: 1.5; }
  h1 { font-size: 1.5rem; } h2 { margin-top: 2rem; font-size: 1.2rem; }
  fieldset { border: 1px solid #e3d6b8; border-radius: 12px; margin: 10px 0; padding: 8px 12px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; background: #fffdf6; }
  legend { font-size: 1.5rem; font-weight: 700; letter-spacing: 0.05em; padding: 0 6px; }
  label { display: inline-flex; align-items: center; justify-content: center; min-width: 56px; min-height: 56px; border: 3px solid transparent; border-radius: 12px; cursor: pointer; background: #fff; }
  label.none { padding: 0 16px; border-color: #e3d6b8; }
  label:has(input:checked) { border-color: #2a7d4f; background: #e6f4ea; }
  label:focus-within { outline: 3px solid #1f5fbf; outline-offset: 2px; }
  input { position: absolute; opacity: 0; }
  img { display: block; }
  .bar { position: fixed; left: 0; right: 0; bottom: 0; background: #fff; border-top: 1px solid #e3d6b8; padding: 12px 16px; display: flex; gap: 12px; align-items: center; justify-content: center; }
  button { font: inherit; font-size: 1.1rem; min-height: 56px; padding: 0 24px; border-radius: 12px; border: 0; background: #2a7d4f; color: #fff; cursor: pointer; }
</style>
</head>
<body>
<h1>Pittogrammi da scegliere</h1>
<p>${words.length} words have no emoji; ARASAAC has a pictogram for them (${date}). For each word, tap the picture that clearly shows <strong>that word</strong> (as a child would name it), or "nessuna" if none does. Skip a word to decide later. Then press "Copia" and paste the line to Claude.</p>
<p>Pictograms: Sergio Palao, ARASAAC (arasaac.org), CC BY-NC-SA, Government of Aragón (Spain).</p>
${sections}
<div class="bar"><span id="count">0 decided</span><button type="button" id="copy">Copia</button></div>
<textarea id="line" readonly hidden rows="4" style="width:100%"></textarea>
<script>
{
  // Choices survive a reload (this browser only) and a new version of the page.
  const KEY = 'parole-pictograms-${date}';
  let picks = {};
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(picks)); } catch {}
    document.getElementById('count').textContent = Object.keys(picks).length + ' decided';
  };
  const restore = (data) => {
    picks = data && typeof data === 'object' ? data : {};
    for (const [word, value] of Object.entries(picks)) {
      const f = [...document.querySelectorAll('fieldset')].find((x) => x.dataset.word === word);
      const input = f && [...f.querySelectorAll('input')].find((i) => i.value === value);
      if (input) input.checked = true;
    }
    save();
  };
  document.addEventListener('change', (e) => {
    const f = e.target.closest('fieldset');
    if (f) { picks[f.dataset.word] = e.target.value; save(); }
  });
  window.claude?.hot?.snapshot?.(() => picks);
  for (const file of ${JSON.stringify(imageFiles)}) {
    fetch(file).then((r) => r.json()).then((map) => {
      for (const img of document.querySelectorAll('img[data-id]')) {
        const src = map[img.dataset.id];
        if (src) img.src = src;
      }
    }).catch(() => {});
  }
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  const start = (d) => restore(d && Object.keys(d).length ? d : stored);
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(null);
  document.getElementById('copy').addEventListener('click', async () => {
    const line = 'pictograms: ' + Object.entries(picks).map(([w, v]) => w + '=' + v).join(' ');
    const box = document.getElementById('line');
    box.value = line;
    try { await navigator.clipboard.writeText(line); document.getElementById('copy').textContent = 'Copiato ✓'; }
    catch { box.hidden = false; box.select(); }
  });
}
</script>
</body>
</html>
`;
}
