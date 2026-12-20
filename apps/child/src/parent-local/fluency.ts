/**
 * Fluency (S24, research rules 3 and 9): once she is accurate, speed is the lasting marker, so
 * parents see whether her letters and syllables are getting quicker. For the parents only: she
 * never sees a time or a clock.
 *
 * Rules:
 * - Only items she already gets right (her last `MASTERY_LAST_RIGHT` answers right) and only
 *   first-try right answers count; meets don't.
 * - "This week" is the last `FLUENCY_WINDOW_DAYS` days, "before" everything earlier. Each side
 *   needs `FLUENCY_MIN_ANSWERS` timed answers.
 * - Times are compared per item (Il suono della lettera's M with itself, never with b d p q's),
 *   and a letter or syllable with several items takes the median of their ratios.
 * - A ratio under `TREND_FASTER` is "getting quicker", over `TREND_SLOWER` "a bit slower", else
 *   "steady". S21's slow flag (`isSlowButRight`) adds "right, still taking time".
 */
import {
  type Attempt,
  isSlowButRight,
  MASTERY_LAST_RIGHT,
  median,
  type Progress,
} from '@parole/core';
import { letterOf, TREND_FASTER, TREND_SLOWER } from './learning';

/** The window called "this week". */
export const FLUENCY_WINDOW_DAYS = 7;
/** Timed right answers needed on each side of the comparison. */
export const FLUENCY_MIN_ANSWERS = 2;

const DAY_MS = 86_400_000;

export type FluencyTrend = 'quicker' | 'steady' | 'slower';

export interface FluencyRow {
  /** A letter in capitals ("M") or a syllable ("ma"). */
  label: string;
  kind: 'letter' | 'syllable';
  /** Median time this week, in ms. */
  recentMs: number;
  /** Median time before, in ms; undefined without enough earlier answers. */
  earlierMs: number | undefined;
  /** Undefined without enough earlier answers (nothing to compare yet). */
  trend: FluencyTrend | undefined;
  /** S21's flag: right, but still much slower than on similar items. */
  slow: boolean;
}

/** The syllable an Il treno item practises (`build:ma`, `read:ma`). */
export function syllableOf(itemId: string): string | undefined {
  return /^(?:build|read):(.+)$/.exec(itemId)?.[1];
}

function labelOf(itemId: string): Pick<FluencyRow, 'label' | 'kind'> | undefined {
  const letter = letterOf(itemId);
  if (letter) return { label: letter.toUpperCase(), kind: 'letter' };
  const syl = syllableOf(itemId);
  return syl ? { label: syl, kind: 'syllable' } : undefined;
}

const getsRight = (progress: Progress, id: string) => {
  const last = progress.words[id]?.lastResults.slice(-MASTERY_LAST_RIGHT) ?? [];
  return last.length >= MASTERY_LAST_RIGHT && last.every(Boolean);
};

/**
 * One row per letter or syllable she gets right and answered this week, letters first, then in
 * the order they first came up.
 */
export function fluencyRows(
  attempts: readonly Attempt[],
  progress: Progress,
  now: number,
): FluencyRow[] {
  const since = now - FLUENCY_WINDOW_DAYS * DAY_MS;
  const byItem = new Map<string, { recent: number[]; earlier: number[] }>();
  for (const a of attempts.slice().sort((x, y) => x.ts - y.ts)) {
    if (a.role === 'meet' || !a.correctFirstTry || a.ts > now || !labelOf(a.itemId)) continue;
    const t = byItem.get(a.itemId) ?? { recent: [], earlier: [] };
    (a.ts >= since ? t.recent : t.earlier).push(a.responseMs);
    byItem.set(a.itemId, t);
  }
  const byLabel = new Map<string, { kind: FluencyRow['kind']; ids: string[] }>();
  for (const [id, t] of byItem) {
    if (t.recent.length < FLUENCY_MIN_ANSWERS || !getsRight(progress, id)) continue;
    const l = labelOf(id) as Pick<FluencyRow, 'label' | 'kind'>;
    const entry = byLabel.get(l.label) ?? { kind: l.kind, ids: [] };
    entry.ids.push(id);
    byLabel.set(l.label, entry);
  }
  const rows = [...byLabel].map(([label, { kind, ids }]): FluencyRow => {
    const times = ids.map((id) => byItem.get(id) as { recent: number[]; earlier: number[] });
    const ratios = times.flatMap((t) => {
      if (t.earlier.length < FLUENCY_MIN_ANSWERS) return [];
      const before = median(t.earlier) as number;
      return before > 0 ? [(median(t.recent) as number) / before] : [];
    });
    const ratio = median(ratios);
    const withEarlier = times.filter((t) => t.earlier.length >= FLUENCY_MIN_ANSWERS);
    return {
      label,
      kind,
      recentMs: median(times.flatMap((t) => t.recent)) as number,
      earlierMs: withEarlier.length > 0 ? median(withEarlier.flatMap((t) => t.earlier)) : undefined,
      trend:
        ratio === undefined
          ? undefined
          : ratio < TREND_FASTER
            ? 'quicker'
            : ratio > TREND_SLOWER
              ? 'slower'
              : 'steady',
      slow: ids.some((id) => isSlowButRight(progress, id)),
    };
  });
  return [...rows.filter((r) => r.kind === 'letter'), ...rows.filter((r) => r.kind === 'syllable')];
}
