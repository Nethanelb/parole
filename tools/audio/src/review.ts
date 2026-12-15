/**
 * The clip review page (`pnpm audio:review`): a local server listing every recording with ▶︎,
 * Approve and Flag. Decisions are written straight back to the manifest.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { recordings } from '@parole/audio-assets';
import { type AudioManifest, audioManifestSchema, type LessonPack } from '@parole/content';
import { clipSource } from './clip-ssml';
import { reviewHtml } from './review-page';

export type Review = 'pending' | 'ok' | 'flagged';

export interface ReviewRow {
  id: string;
  kind: string;
  label: string;
  file: string;
  voice: string;
  source: string;
  review: Review;
  note: string;
  durationMs: number;
}

/** One row per recording (primary and alt voices), in id order. */
export function reviewRows(manifest: AudioManifest, pack: LessonPack): ReviewRow[] {
  return Object.entries(manifest.clips).flatMap(([id, entry]) => {
    let label = id;
    let kind = id.split('/')[1] ?? '';
    try {
      ({ label, kind } = clipSource(id, pack));
    } catch {}
    return recordings(entry).map((r) => ({
      id,
      kind,
      label,
      file: r.file,
      voice: r.voice ?? '',
      source: r.source,
      review: r.review,
      note: r.note ?? '',
      durationMs: r.durationMs,
    }));
  });
}

/** Sets the review of the recording stored in `file`; a note only goes with `flagged`. */
export function applyReview(
  manifest: AudioManifest,
  file: string,
  review: Review,
  note = '',
): AudioManifest {
  const out = structuredClone(manifest);
  for (const entry of Object.values(out.clips))
    for (const r of [entry, ...(entry.variants ?? [])]) {
      if (r.file !== file) continue;
      r.review = review;
      if (review === 'flagged' && note.trim()) r.note = note.trim();
      else delete r.note;
      return out;
    }
  throw new Error(`no clip with file ${file}`);
}

export interface ReviewServerOptions {
  manifestPath: string;
  /** The audio-assets package folder. */
  dir: string;
  pack: LessonPack;
}

const read = (path: string) => audioManifestSchema.parse(JSON.parse(readFileSync(path, 'utf8')));

async function body(req: import('node:http').IncomingMessage): Promise<string> {
  let s = '';
  for await (const chunk of req) {
    s += chunk;
    if (s.length > 10_000) throw new Error('body too large');
  }
  return s;
}

export function createReviewServer(opts: ReviewServerOptions): Server {
  const clipsRoot = normalize(join(opts.dir, 'clips')) + sep;
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const send = (status: number, type: string, data: string | Buffer) => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
      res.end(data);
    };
    try {
      if (req.method === 'GET' && url.pathname === '/')
        return send(200, 'text/html; charset=utf-8', reviewHtml());
      if (req.method === 'GET' && url.pathname === '/api/clips')
        return send(
          200,
          'application/json',
          JSON.stringify(reviewRows(read(opts.manifestPath), opts.pack)),
        );
      if (req.method === 'GET' && url.pathname.startsWith('/clips/')) {
        const path = normalize(join(opts.dir, decodeURIComponent(url.pathname)));
        if (!path.startsWith(clipsRoot) || extname(path) !== '.mp3')
          return send(404, 'text/plain', 'not found');
        return send(200, 'audio/mpeg', readFileSync(path));
      }
      if (req.method === 'POST' && url.pathname === '/api/review') {
        const { file, review, note } = JSON.parse(await body(req)) as {
          file: string;
          review: Review;
          note?: string;
        };
        if (!['pending', 'ok', 'flagged'].includes(review))
          return send(400, 'text/plain', 'bad review');
        // Re-read every time, so a generate run in between isn't overwritten with stale data.
        const next = applyReview(read(opts.manifestPath), file, review, note);
        writeFileSync(opts.manifestPath, `${JSON.stringify(next, null, 2)}\n`);
        return send(200, 'application/json', '{"ok":true}');
      }
      send(404, 'text/plain', 'not found');
    } catch (e) {
      send(500, 'text/plain', e instanceof Error ? e.message : String(e));
    }
  });
}
