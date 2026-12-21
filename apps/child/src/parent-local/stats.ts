/** What the parent view's Progress card shows, computed from progress and the attempts log. */
import type { Word } from '@parole/content';
import { averageLevel, isoWeek, type PackWord, type Progress, type SkillId } from '@parole/core';

/** Skills in the order the card lists them (the meet round and the demo game are not skills). */
export const PARENT_SKILLS = [
  'letter-sound',
  'minimal-pairs',
  'rhyme',
  'syllable-count',
  'blending',
  'segmenting',
  'letter-confusion',
  'mirror-letters',
  'syllable-reading',
  'syllable-building',
  'dictation',
  'double-letters',
  'reading',
  'sentence-reading',
  'letter-writing',
  'c-g-rule',
  'word-boundaries',
] as const satisfies readonly SkillId[];

export type ParentSkill = (typeof PARENT_SKILLS)[number];

export interface SkillRow {
  skill: ParentSkill;
  /** First-try answers. */
  answers: number;
  /** First-try accuracy, 0 to 100; undefined when not practised yet. */
  pct: number | undefined;
}

export function skillRows(progress: Progress): SkillRow[] {
  return PARENT_SKILLS.map((skill) => {
    const s = progress.skills[skill];
    const answers = s ? s.ok + s.ko : 0;
    return {
      skill,
      answers,
      pct: s && answers > 0 ? Math.round((100 * s.ok) / answers) : undefined,
    };
  });
}

export interface TrickyWord {
  text: string;
  misses: number;
}

/** Pack words with first-try misses: recent misses first, then most misses. */
export function trickiestWords(progress: Progress, words: readonly Word[], n = 6): TrickyWord[] {
  return words
    .flatMap((word) => {
      const w = progress.words[word.id];
      return w && w.ko > 0 ? [{ text: word.text, misses: w.ko, recent: w.koRecent }] : [];
    })
    .sort((a, b) => b.recent - a.recent || b.misses - a.misses || (a.text < b.text ? -1 : 1))
    .slice(0, n)
    .map(({ text, misses }) => ({ text, misses }));
}

export interface PairRow {
  pair: string;
  misses: number;
  answers: number;
}

/** Letter pairs she has mixed up at least once, most mix-ups first. */
export function confusedPairs(progress: Progress): PairRow[] {
  return Object.entries(progress.pairs)
    .filter(([, p]) => p.ko > 0)
    .map(([pair, p]) => ({ pair, misses: p.ko, answers: p.ok + p.ko }))
    .sort((a, b) => b.misses - a.misses || (a.pair < b.pair ? -1 : 1));
}

export function newWordsThisWeek(progress: Progress, now: number): number {
  return progress.newWordsMet[isoWeek(now)] ?? 0;
}

/** Monday 00:00 UTC of the ISO week holding `now` (weeks are UTC, as in core's `isoWeek`). */
export function weekStart(now: number): number {
  const d = new Date(now);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const weekday = d.getUTCDay() || 7;
  return day - (weekday - 1) * 86_400_000;
}

/** A pause longer than this ends a stretch of play. */
export const PLAY_GAP_MS = 5 * 60_000;
/** Time counted for the first answer of a stretch (the round before it had no earlier answer). */
export const FIRST_ANSWER_MS = 20_000;

/**
 * Time played, estimated from answer times (attempts have no duration): the time between
 * answers less than `PLAY_GAP_MS` apart, plus `FIRST_ANSWER_MS` for each stretch.
 */
export function timePlayedMs(timestamps: readonly number[]): number {
  const ts = timestamps.slice().sort((a, b) => a - b);
  let total = 0;
  ts.forEach((t, i) => {
    const gap = i === 0 ? Number.POSITIVE_INFINITY : t - (ts[i - 1] as number);
    total += gap <= PLAY_GAP_MS ? gap : FIRST_ANSWER_MS;
  });
  return total;
}

export interface LevelRow {
  gameId: string;
  /** Average level (1 to 3) of the game's items she has played, one decimal. */
  level: number;
}

/**
 * Her level per game (S18b): the average of core's `itemLevel` over the game's items she has
 * played. Games she hasn't played yet are left out. `games` give each game's items.
 */
export function levelRows<P>(
  progress: Progress,
  words: readonly PackWord[],
  games: readonly { id: string; eligible(items: readonly PackWord[], pack: P): PackWord[] }[],
  pack: P,
): LevelRow[] {
  const out: LevelRow[] = [];
  for (const g of games) {
    const level = averageLevel(
      progress,
      g.eligible(words, pack).map((w) => w.id),
    );
    if (level !== undefined) out.push({ gameId: g.id, level: Math.round(level * 10) / 10 });
  }
  return out;
}
