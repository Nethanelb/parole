/**
 * The voice audition: 20 fixed Italian items in every chosen voice, written as MP3 files plus
 * an `index.html` grid (items × voices) that works from the disk, with notes kept in localStorage.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TtsAdapter, Voice } from './adapters';
import { escapeXml, phoneme, sentence, slow, syllables, word } from './ssml';

export interface AuditionItem {
  /** File name (without `.mp3`). */
  id: string;
  /** What the grid shows. */
  label: string;
  /** What to listen for (see docs/audio-audition.md). */
  listenFor: string;
  ssml: string;
}

export const AUDITION_LOCALE = 'it-IT';

/** Fixed on purpose: every voice says exactly the same 20 things. */
export const AUDITION_ITEMS: readonly AuditionItem[] = [
  { id: 'mano', label: 'mano', listenFor: 'clear open vowels', ssml: word('mano') },
  { id: 'mano-slow', label: 'mano (slow)', listenFor: 'still natural at 70%', ssml: slow('mano') },
  {
    id: 'ma-no',
    label: 'ma · no',
    listenFor: 'two clean syllables, a real pause',
    ssml: syllables(['ma', 'no']),
  },
  { id: 'nave', label: 'nave', listenFor: 'V is voiced, not F', ssml: word('nave') },
  { id: 'zaino', label: 'zaino', listenFor: 'Z as /dz/ (voiced)', ssml: word('zaino') },
  { id: 'pizza', label: 'pizza', listenFor: 'ZZ as long /tts/', ssml: word('pizza') },
  { id: 'gnomo', label: 'gnomo', listenFor: 'GN as one sound /ɲ/', ssml: word('gnomo') },
  { id: 'chiave', label: 'chiave', listenFor: 'CH as /k/', ssml: word('chiave') },
  { id: 'palla', label: 'palla', listenFor: 'LL clearly longer than in pala', ssml: word('palla') },
  { id: 'pala', label: 'pala', listenFor: 'single L', ssml: word('pala') },
  { id: 'sole', label: 'sole', listenFor: 'O vs A: sole', ssml: word('sole') },
  { id: 'sale', label: 'sale', listenFor: 'O vs A: sale', ssml: word('sale') },
  {
    id: 'sound-m',
    label: '/m/',
    listenFor: 'a hummed sound, not "emme"',
    ssml: phoneme('mː', 'mmm'),
  },
  {
    id: 'sound-s',
    label: '/s/',
    listenFor: 'a hiss, not "esse"',
    ssml: phoneme('sː', 'sss'),
  },
  {
    id: 'sound-dz',
    label: '/dz/',
    listenFor: 'a buzzing /dz/, not "zeta"',
    ssml: phoneme('dz', 'z'),
  },
  {
    id: 'sound-v',
    label: '/v/',
    listenFor: 'a buzz, not "vu"',
    ssml: phoneme('vː', 'vvv'),
  },
  {
    id: 'name-emme',
    label: 'emme (letter name)',
    listenFor: 'compare with /m/: they must differ',
    ssml: word('emme'),
  },
  {
    id: 'sentence-rana',
    label: 'La rana salta.',
    listenFor: 'calm pace, no rushing',
    ssml: sentence('La rana salta.'),
  },
  {
    id: 'sentence-barca',
    label: 'La barca va sul mare.',
    listenFor: 'warm, friendly sentence melody',
    ssml: sentence('La barca va sul mare.'),
  },
  {
    id: 'bravissima',
    label: 'Bravissima!',
    listenFor: 'praise that sounds glad, not fake',
    ssml: word('Bravissima!'),
  },
];

const KIND_RANK: Record<string, number> = { Neural2: 0, Neural: 0, Wavenet: 1 };

/**
 * The default voices: Google Neural2/Wavenet and Azure neural voices, female first.
 * `names` picks voices by name instead (from the printed list); `max` caps each vendor.
 */
export function pickVoices(
  voices: readonly Voice[],
  opts: { names?: readonly string[]; max?: number } = {},
): Voice[] {
  if (opts.names?.length) {
    const want = new Set(opts.names);
    return voices.filter((v) => want.has(v.name));
  }
  const eligible = voices.filter((v) =>
    v.vendor === 'google'
      ? v.kind === 'Neural2' || v.kind === 'Wavenet'
      : v.vendor === 'azure'
        ? v.kind === 'Neural'
        : true,
  );
  const sorted = [...eligible].sort(
    (a, b) =>
      Number(a.gender !== 'female') - Number(b.gender !== 'female') ||
      (KIND_RANK[a.kind ?? ''] ?? 2) - (KIND_RANK[b.kind ?? ''] ?? 2) ||
      a.name.localeCompare(b.name),
  );
  return sorted.slice(0, opts.max ?? 4);
}

/** Folder name per voice: `google-it-IT-Neural2-A`. */
export function voiceDir(v: Voice): string {
  return `${v.vendor}-${v.name}`.replace(/[^A-Za-z0-9._-]/g, '_');
}

export type CellResult = { ok: true } | { ok: false; error: string };

export interface AuditionColumn {
  voice: Voice;
  dir: string;
  cells: Record<string, CellResult>;
}

/**
 * Synthesises every item in every voice into `outDir/<vendor>-<voice>/<item>.mp3`.
 * Files already there are kept (re-runs cost nothing) unless `force`. A failed item is
 * recorded in its cell and the run goes on.
 */
export async function runAudition(
  adapters: ReadonlyMap<TtsAdapter['id'], TtsAdapter>,
  voices: readonly Voice[],
  outDir: string,
  opts: {
    items?: readonly AuditionItem[];
    force?: boolean;
    redact?: (s: string) => string;
    log?: (s: string) => void;
  } = {},
): Promise<AuditionColumn[]> {
  const items = opts.items ?? AUDITION_ITEMS;
  const columns: AuditionColumn[] = [];
  for (const voice of voices) {
    const adapter = adapters.get(voice.vendor);
    if (!adapter) throw new Error(`No adapter for ${voice.vendor}`);
    const dir = voiceDir(voice);
    mkdirSync(join(outDir, dir), { recursive: true });
    const cells: Record<string, CellResult> = {};
    let made = 0;
    for (const item of items) {
      const file = join(outDir, dir, `${item.id}.mp3`);
      if (!opts.force && existsSync(file)) {
        cells[item.id] = { ok: true };
        continue;
      }
      try {
        writeFileSync(file, await adapter.synth({ ssml: item.ssml, voice }));
        cells[item.id] = { ok: true };
        made++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        cells[item.id] = { ok: false, error: opts.redact ? opts.redact(msg) : msg };
      }
    }
    const failed = Object.values(cells).filter((c) => !c.ok).length;
    opts.log?.(`${dir}: ${made} new, ${failed} failed`);
    columns.push({ voice, dir, cells });
  }
  return columns;
}

const h = escapeXml;

/** The grid page. Self-contained (no external files but the MP3s), opens from the disk. */
export function auditionHtml(
  columns: readonly AuditionColumn[],
  items: readonly AuditionItem[] = AUDITION_ITEMS,
): string {
  const head = columns
    .map(
      (c) =>
        `<th scope="col"><span class="vendor">${h(c.voice.vendor)}</span><br>${h(c.voice.name)}` +
        `<br><span class="meta">${h(c.voice.gender)}${c.voice.kind ? ` · ${h(c.voice.kind)}` : ''}</span></th>`,
    )
    .join('');
  const rows = items
    .map((item) => {
      const cells = columns
        .map((c) => {
          const r = c.cells[item.id];
          if (!r?.ok)
            return `<td class="fail" title="${h(r?.error ?? 'not generated')}">failed</td>`;
          const src = `${c.dir}/${item.id}.mp3`;
          return `<td><button type="button" data-src="${h(src)}" aria-label="Play ${h(item.label)}, ${h(c.voice.name)}">▶</button></td>`;
        })
        .join('');
      return `<tr><th scope="row">${h(item.label)}<br><span class="meta">${h(item.listenFor)}</span></th>${cells}</tr>`;
    })
    .join('\n');
  const notes = columns
    .map(
      (c) =>
        `<td><label class="pick"><input type="radio" name="pick" value="${h(c.dir)}"> my pick</label>` +
        `<textarea data-key="${h(c.dir)}" aria-label="Notes on ${h(c.voice.name)}" rows="6"></textarea></td>`,
    )
    .join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Parole voice audition</title>
<style>
  :root { color-scheme: light dark; --bg: #fdf8ec; --fg: #222; --line: #d8cfb8; }
  @media (prefers-color-scheme: dark) { :root { --bg: #1d1b16; --fg: #eee; --line: #555; } }
  body { font: 18px/1.5 system-ui, sans-serif; background: var(--bg); color: var(--fg); margin: 1rem; }
  table { border-collapse: collapse; }
  th, td { border: 1px solid var(--line); padding: .4rem .6rem; text-align: left; vertical-align: top; }
  thead th { position: sticky; top: 0; background: var(--bg); }
  .meta { font-size: .8em; opacity: .75; font-weight: normal; }
  .vendor { text-transform: uppercase; font-size: .75em; letter-spacing: .08em; }
  button { min-width: 56px; min-height: 56px; font-size: 1.2rem; cursor: pointer; }
  button.playing { outline: 3px solid #2a7; }
  td.fail { opacity: .6; }
  textarea { width: 12rem; font: inherit; }
  .pick { display: block; margin-bottom: .3rem; }
</style>
</head>
<body>
<h1>Parole voice audition</h1>
<p>Listen with an Italian speaker. What to listen for is under each item and in <code>docs/audio-audition.md</code>.
Notes and your pick stay in this browser only.</p>
<table>
<thead><tr><th scope="col">Item</th>${head}</tr></thead>
<tbody>
${rows}
<tr><th scope="row">Notes</th>${notes}</tr>
</tbody>
</table>
<script>
  const KEY = 'parole-audition:';
  let audio = null;
  document.querySelectorAll('button[data-src]').forEach((b) => {
    b.addEventListener('click', () => {
      if (audio) audio.pause();
      document.querySelectorAll('button.playing').forEach((x) => x.classList.remove('playing'));
      audio = new Audio(b.dataset.src);
      b.classList.add('playing');
      audio.addEventListener('ended', () => b.classList.remove('playing'));
      audio.play();
    });
  });
  document.querySelectorAll('textarea[data-key]').forEach((t) => {
    t.value = localStorage.getItem(KEY + t.dataset.key) || '';
    t.addEventListener('input', () => localStorage.setItem(KEY + t.dataset.key, t.value));
  });
  const pick = localStorage.getItem(KEY + 'pick');
  document.querySelectorAll('input[name=pick]').forEach((r) => {
    r.checked = r.value === pick;
    r.addEventListener('change', () => localStorage.setItem(KEY + 'pick', r.value));
  });
</script>
</body>
</html>
`;
}
