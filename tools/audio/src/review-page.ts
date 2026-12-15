/** The review page: one self-contained HTML document (no external scripts, fonts or CDNs). */

export function reviewHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Parole: review audio clips</title>
<style>
  :root { color-scheme: light dark; --bg: #fbf7ee; --fg: #222; --line: #ddd4c2; --sel: #ffe9a8;
    --ok: #1d7a4a; --flag: #a4471b; font: 17px/1.5 system-ui, sans-serif; }
  @media (prefers-color-scheme: dark) { :root { --bg: #1d1b17; --fg: #eee; --line: #3c372d; --sel: #4a3f1c; --ok: #7fd3a5; --flag: #f0a27a; } }
  body { margin: 0; background: var(--bg); color: var(--fg); }
  header { position: sticky; top: 0; background: var(--bg); padding: 12px 16px; border-bottom: 1px solid var(--line); z-index: 1; }
  h1 { font-size: 1.2rem; margin: 0 0 8px; }
  .bar { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
  .keys { font-size: .85rem; opacity: .8; margin-top: 6px; }
  kbd { border: 1px solid var(--line); border-radius: 4px; padding: 0 4px; }
  select, button { font: inherit; min-height: 40px; }
  table { border-collapse: collapse; width: 100%; }
  td, th { text-align: left; padding: 6px 10px; border-bottom: 1px solid var(--line); vertical-align: middle; }
  tr.sel { background: var(--sel); }
  td.label { font-size: 1.15rem; }
  .muted { opacity: .7; font-size: .85rem; }
  .ok { color: var(--ok); font-weight: 600; }
  .flagged { color: var(--flag); font-weight: 600; }
  button.play { min-width: 48px; }
</style>
</head>
<body>
<header>
  <h1>Review audio clips</h1>
  <div class="bar">
    <label>Status <select id="status"><option value="pending">pending</option><option value="flagged">flagged</option><option value="ok">approved</option><option value="">all</option></select></label>
    <label>Kind <select id="kind"><option value="">all</option><option>word</option><option>letter</option><option>syllable</option><option>sentence</option><option>ui</option></select></label>
    <label>Voice <select id="voice"><option value="">all</option></select></label>
    <span id="count" aria-live="polite"></span>
  </div>
  <div class="keys">Keys: <kbd>↑</kbd>/<kbd>↓</kbd> move · <kbd>Space</kbd> play · <kbd>A</kbd> approve and go on · <kbd>F</kbd> flag with a note · <kbd>U</kbd> back to pending. Listen for: the right word, Italian sounds (gn, gli, z, double letters), letter <strong>sounds</strong> (not names), calm pace, nothing cut off.</div>
</header>
<main>
<table>
  <thead><tr><th>Play</th><th>Says</th><th>Clip</th><th>Voice</th><th>Status</th><th>Decide</th></tr></thead>
  <tbody id="rows"></tbody>
</table>
</main>
<audio id="player"></audio>
<script>
const $ = (id) => document.getElementById(id);
let all = [], shown = [], sel = 0;
const audio = $('player');
const short = (v) => v.replace(/^[a-z]{2}-[A-Z]{2}-/, '').replace(/Neural$/, '');

async function load() {
  all = await (await fetch('/api/clips')).json();
  const voices = [...new Set(all.map((r) => r.voice))].sort();
  $('voice').innerHTML = '<option value="">all</option>' + voices.map((v) => '<option value="' + v + '">' + short(v) + '</option>').join('');
  render();
}

function render(keepFile) {
  const st = $('status').value, kind = $('kind').value, voice = $('voice').value;
  shown = all.filter((r) => (!st || r.review === st) && (!kind || r.kind === kind) && (!voice || r.voice === voice));
  const i = keepFile ? shown.findIndex((r) => r.file === keepFile) : -1;
  sel = Math.min(Math.max(i, 0), Math.max(shown.length - 1, 0));
  $('count').textContent = shown.length + ' of ' + all.length + ' clips · ' +
    all.filter((r) => r.review === 'pending').length + ' pending · ' + all.filter((r) => r.review === 'flagged').length + ' flagged';
  const tb = $('rows');
  tb.textContent = '';
  shown.forEach((r, i) => {
    const tr = document.createElement('tr');
    tr.dataset.i = i;
    if (i === sel) tr.className = 'sel';
    const cell = (text, cls) => { const td = document.createElement('td'); td.textContent = text; if (cls) td.className = cls; tr.append(td); return td; };
    const play = document.createElement('button');
    play.className = 'play'; play.textContent = '▶︎'; play.setAttribute('aria-label', 'Play ' + r.label);
    play.onclick = () => { select(i); playSel(); };
    tr.append(Object.assign(document.createElement('td'), {}));
    tr.lastChild.append(play);
    cell(r.label, 'label');
    const idCell = cell(r.id, 'muted');
    idCell.append(document.createElement('br'), (r.durationMs / 1000).toFixed(2) + ' s · ' + r.source);
    cell(short(r.voice));
    cell(r.review === 'ok' ? 'approved' : r.review + (r.note ? ': ' + r.note : ''), r.review);
    const td = document.createElement('td');
    const ok = Object.assign(document.createElement('button'), { textContent: 'Approve' });
    ok.onclick = () => { select(i); decide('ok'); };
    const fl = Object.assign(document.createElement('button'), { textContent: 'Flag' });
    fl.onclick = () => { select(i); flag(); };
    td.append(ok, ' ', fl);
    tr.append(td);
    tb.append(tr);
  });
}

function select(i) {
  const rows = $('rows').children;
  rows[sel]?.classList.remove('sel');
  sel = Math.min(Math.max(i, 0), shown.length - 1);
  rows[sel]?.classList.add('sel');
  rows[sel]?.scrollIntoView({ block: 'nearest' });
}

function playSel() {
  const r = shown[sel];
  if (!r) return;
  audio.src = '/' + r.file + '?t=' + Date.now();
  audio.play();
}

async function decide(review, note) {
  const r = shown[sel];
  if (!r) return;
  const res = await fetch('/api/review', { method: 'POST', body: JSON.stringify({ file: r.file, review, note }) });
  if (!res.ok) { alert('Could not save: ' + (await res.text())); return; }
  r.review = review; r.note = review === 'flagged' ? (note || '') : '';
  // Go on to the next clip: if this one leaves the filtered list, the next one takes its place.
  const st = $('status').value;
  if (st && st !== review) render(shown[sel + 1]?.file);
  else {
    render(r.file);
    if (review === 'ok') select(sel + 1);
  }
}

function flag() {
  const r = shown[sel];
  if (!r) return;
  const note = prompt('What is wrong with "' + r.label + '"? (e.g. wrong stress, sounds like a letter name)', r.note || '');
  if (note !== null) decide('flagged', note);
}

document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'arrowdown' || k === 'j') { select(sel + 1); e.preventDefault(); }
  else if (k === 'arrowup' || k === 'k') { select(sel - 1); e.preventDefault(); }
  else if (k === ' ') { playSel(); e.preventDefault(); }
  else if (k === 'a') { decide('ok').then(playSel); }
  else if (k === 'f') { flag(); }
  else if (k === 'u') { decide('pending'); }
});
for (const id of ['status', 'kind', 'voice']) $(id).onchange = () => render();
load();
</script>
</body>
</html>
`;
}
