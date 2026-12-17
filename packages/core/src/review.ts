/**
 * Spaced review (S21, research rule 7): a Leitner box per item, folded from the attempts log (no
 * separate store). Expanding gaps beat a fixed 24 h for young children.
 *
 * Rules (agreed with the parents, 2026-12-17; starting values, tuned later):
 * - Boxes: 0 = again this session, then 1 day, 3 days, 1 week, 2 weeks, 1 month (`BOX_DAYS`).
 * - A first-try right answer on or after the item's due day moves it up one box; right answers
 *   before it is due change nothing.
 * - A first-try miss drops one box (not back to the start) and makes the new gap start today.
 * - "Remembered" answers, meets and graced preview misses don't move it.
 */
import { dayNumber } from './mastery';
import type { Progress, WordProgress } from './progress';

/** Days until due, per box. */
export const BOX_DAYS: readonly number[] = [0, 1, 3, 7, 14, 30];
export const MAX_BOX = BOX_DAYS.length - 1;

/** The box fields of a new item: box 0, due at once. */
export function emptyBoxFields(): Pick<WordProgress, 'box' | 'boxDay'> {
  return { box: 0, boxDay: -1 };
}

/** The day an item is due (a day number, see `dayNumber`). */
export function dueDay(w: Pick<WordProgress, 'box' | 'boxDay'>): number {
  return w.boxDay + (BOX_DAYS[w.box] ?? 0);
}

/** Folds one counted scored answer into the item's box. */
export function foldBox(w: WordProgress, correct: boolean, day: number): void {
  if (!correct) {
    w.box = Math.max(0, w.box - 1);
    w.boxDay = day;
    return;
  }
  if (day >= dueDay(w)) {
    w.box = Math.min(MAX_BOX, w.box + 1);
    w.boxDay = day;
  }
}

/** Played (scored at least once) and due today or earlier. */
export function isDue(progress: Progress, id: string, now: number, timeZone?: string): boolean {
  const w = progress.words[id];
  return !!w && w.appearances > 0 && dayNumber(now, timeZone) >= dueDay(w);
}

/**
 * Rule: the items of `ids` that are due, most overdue (in days, relative to the box's gap) first,
 * then lower box, then id.
 */
export function dueItems(
  progress: Progress,
  ids: readonly string[],
  now: number,
  timeZone?: string,
): string[] {
  const today = dayNumber(now, timeZone);
  return [...new Set(ids)]
    .flatMap((id) => {
      const w = progress.words[id];
      if (!w || w.appearances === 0 || today < dueDay(w)) return [];
      const late = (today - dueDay(w)) / Math.max(1, BOX_DAYS[w.box] ?? 1);
      return [{ id, late, box: w.box }];
    })
    .sort((a, b) => b.late - a.late || a.box - b.box || (a.id < b.id ? -1 : 1))
    .map(({ id }) => id);
}
