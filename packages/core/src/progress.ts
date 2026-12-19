/**
 * Progress is always computed from the attempts log: `computeProgress` folds the whole log,
 * `applyAttempt` adds one new attempt to an existing result. Both give the same answer.
 */
import {
  dayNumber,
  emptyMasteryFields,
  type FoldOptions,
  foldMastery,
  foldSkillTime,
  slowItems,
} from './mastery';
import { emptyBoxFields, foldBox } from './review';
import type { Attempt, SkillId } from './types';

/** Mastery is first-try accuracy over this many recent scored attempts of a skill. */
export const MASTERY_WINDOW = 20;
/** Misses on a preview word don't lower mastery for its first this-many preview appearances. */
export const PREVIEW_GRACE = 3;
/** An error stops counting as recent after this many later correct answers on the same word. */
export const ERROR_AGING = 3;
/**
 * A first-try right answer this soon after a miss on the same item is "remembered", not
 * learned (she may recall the picture or the answer she was just shown): it doesn't count for mastery, levels or error aging.
 */
export const REMEMBER_WINDOW_MS = 30 * 60_000;
/** How many recent tries and answer times are kept per item. */
export const ITEM_RECENT = 5;
/** How many recent answer times are kept per skill (her usual speed). */
export const SKILL_RECENT_MS = 30;
/** Bumped when `Progress` changes shape or rules, so stored snapshots are rebuilt from the log. */
export const PROGRESS_SHAPE = 4;
/**
 * Answers slower than this stay out of every time record and the pace rule (S22e): she was
 * called away, or the app was paused before S22e. Paused time is already left out by the app.
 */
export const MAX_COUNTED_MS = 60_000;

/** Rule (S22e): an answer time counts only up to `MAX_COUNTED_MS`. */
export function timeCounts(a: Pick<Attempt, 'responseMs'>): boolean {
  return a.responseMs <= MAX_COUNTED_MS;
}

export interface WordProgress {
  /** Every attempt on the word, meets included. */
  seen: number;
  /** Scored attempts right / wrong on the first try (meets are not scored). */
  ok: number;
  ko: number;
  /** Errors that have had fewer than `ERROR_AGING` correct answers since. */
  koRecent: number;
  /** For each recent error, how many correct answers have followed it (oldest first). */
  okAfterRecentKo: number[];
  firstSeenTs: number;
  lastTs: number;
  meets: number;
  /** Scored attempts (not meets). */
  appearances: number;
  /** Attempts with the `preview` role. */
  previewAppearances: number;
  /** Time of the last scored first-try miss; 0 if none. */
  lastKoTs: number;
  /** Right answers that came too soon after a miss to count (`REMEMBER_WINDOW_MS`). */
  remembered: number;
  /** `tries` of the last `ITEM_RECENT` scored attempts that recorded it, oldest first. */
  recentTries: number[];
  /** `responseMs` of the last `ITEM_RECENT` scored attempts, oldest first. */
  recentMs: number[];
  /* Strict mastery (S21, `mastery.ts`): counted answers only (not remembered, not graced). */
  /** Separate days with a first-try right answer, in any game. */
  successDays: number;
  /** Day number (`dayNumber`) of the last such day; -1 if none. */
  lastSuccessDay: number;
  /** A success came at least `MASTERY_GAP_DAYS` after the previous success day. */
  gapSuccess: boolean;
  /** The same three, for production games only (`isProduction`). */
  prodDays: number;
  lastProdDay: number;
  gapProd: boolean;
  /** First-try results of the last `MASTERY_RECENT` counted answers, oldest first. */
  lastResults: boolean[];
  /** The last `FLUENCY_RECENT` answer times per skill (for "slow but right"). */
  msBySkill: Partial<Record<SkillId, number[]>>;
  /* Spaced review (S21, `review.ts`). */
  /** Leitner box, 0 to `MAX_BOX`. */
  box: number;
  /** Day number the box was last set; -1 before her first answer. */
  boxDay: number;
}

export interface SkillProgress {
  ok: number;
  ko: number;
  /** The last `MASTERY_WINDOW` results that count for mastery, oldest first. */
  recent: boolean[];
  /** Share of `recent` that is correct, 0 to 1; 0 when there is nothing yet. */
  mastery: number;
  /** `responseMs` of the last `SKILL_RECENT_MS` scored attempts: her usual speed. */
  recentMs: number[];
}

export interface PairProgress {
  ok: number;
  ko: number;
}

export interface Progress {
  /** `PROGRESS_SHAPE` when computed; an older stored snapshot lacks it. */
  shape: number;
  words: Record<string, WordProgress>;
  skills: Partial<Record<SkillId, SkillProgress>>;
  /** Items she gets right but still slowly (`slowItems`): they stay in practice. */
  slow: Record<string, true>;
  /** Letter confusions, keyed like "M/N". */
  pairs: Record<string, PairProgress>;
  /** One per round she finished (S22e: effort, not first-try accuracy); none for rounds she left. */
  stars: number;
  /** Words met for the first time, by ISO week ("2026-W51", UTC). */
  newWordsMet: Record<string, number>;
  /** Attempt ids already folded in, so a re-synced attempt is not counted twice. */
  attemptIds: Record<string, true>;
  attempts: number;
  lastTs: number;
}

export function emptyProgress(): Progress {
  return {
    shape: PROGRESS_SHAPE,
    words: {},
    skills: {},
    slow: {},
    pairs: {},
    stars: 0,
    newWordsMet: {},
    attemptIds: {},
    attempts: 0,
    lastTs: 0,
  };
}

/** Log order: by time, then id, so the fold is deterministic whatever order rows arrive in. */
export function compareAttempts(a: Attempt, b: Attempt): number {
  return a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Folds the whole attempts log. The input order doesn't matter; duplicate ids count once.
 * Days (strict mastery, review boxes) are in `opts.timeZone`, by default the device's.
 */
export function computeProgress(attempts: readonly Attempt[], opts: FoldOptions = {}): Progress {
  const p = emptyProgress();
  for (const a of attempts.slice().sort(compareAttempts)) foldInto(p, a, opts);
  p.slow = slowItems(p);
  return p;
}

/**
 * Adds one attempt and returns a new `Progress`; the input is not changed.
 * Attempts must arrive in log order (see `compareAttempts`), as they do during play.
 */
export function applyAttempt(
  progress: Progress,
  attempt: Attempt,
  opts: FoldOptions = {},
): Progress {
  if (progress.attemptIds[attempt.id]) return progress;
  const next: Progress = {
    ...progress,
    words: { ...progress.words },
    skills: { ...progress.skills },
    pairs: { ...progress.pairs },
    newWordsMet: { ...progress.newWordsMet },
    attemptIds: { ...progress.attemptIds },
  };
  const w = next.words[attempt.itemId];
  if (w)
    next.words[attempt.itemId] = {
      ...w,
      okAfterRecentKo: w.okAfterRecentKo.slice(),
      recentTries: w.recentTries.slice(),
      recentMs: w.recentMs.slice(),
      lastResults: w.lastResults.slice(),
      msBySkill: { ...w.msBySkill },
    };
  const s = next.skills[attempt.skill];
  if (s)
    next.skills[attempt.skill] = { ...s, recent: s.recent.slice(), recentMs: s.recentMs.slice() };
  const pr = attempt.pair ? next.pairs[attempt.pair] : undefined;
  if (attempt.pair && pr) next.pairs[attempt.pair] = { ...pr };
  foldInto(next, attempt, opts);
  next.slow = slowItems(next);
  return next;
}

/** Mutates `p`: only call it on a fresh object or one whose touched entries were copied. */
function foldInto(p: Progress, a: Attempt, opts: FoldOptions): void {
  if (p.attemptIds[a.id]) return;
  p.attemptIds[a.id] = true;
  p.attempts += 1;
  p.lastTs = Math.max(p.lastTs, a.ts);
  // Rule (S22e): a star for every finished round, whatever the tries.
  if (!a.left) p.stars += 1;

  let word = p.words[a.itemId];
  const isNew = !word;
  if (!word) {
    word = {
      seen: 0,
      ok: 0,
      ko: 0,
      koRecent: 0,
      okAfterRecentKo: [],
      firstSeenTs: a.ts,
      lastTs: a.ts,
      meets: 0,
      appearances: 0,
      previewAppearances: 0,
      lastKoTs: 0,
      remembered: 0,
      recentTries: [],
      recentMs: [],
      ...emptyMasteryFields(),
      ...emptyBoxFields(),
    };
    p.words[a.itemId] = word;
  }
  word.seen += 1;
  word.lastTs = a.ts;

  if (isNew && (a.role === 'meet' || a.role === 'preview')) {
    const week = isoWeek(a.ts);
    p.newWordsMet[week] = (p.newWordsMet[week] ?? 0) + 1;
  }

  if (a.role === 'meet') {
    word.meets += 1;
    return;
  }

  const graced = a.role === 'preview' && word.previewAppearances < PREVIEW_GRACE;
  word.appearances += 1;
  if (a.role === 'preview') word.previewAppearances += 1;

  const timed = timeCounts(a);
  if (timed) {
    pushRecent(word.recentMs, a.responseMs, ITEM_RECENT);
    foldSkillTime(word, a.skill, a.responseMs);
  }
  if (a.tries !== undefined) pushRecent(word.recentTries, a.tries, ITEM_RECENT);

  let skill = p.skills[a.skill];
  if (!skill) {
    skill = { ok: 0, ko: 0, recent: [], mastery: 0, recentMs: [] };
    p.skills[a.skill] = skill;
  }
  if (timed) pushRecent(skill.recentMs, a.responseMs, SKILL_RECENT_MS);

  // Rule: right too soon after a miss on the same item = remembered: counts for nothing.
  if (a.correctFirstTry && word.lastKoTs > 0 && a.ts - word.lastKoTs < REMEMBER_WINDOW_MS) {
    word.remembered += 1;
    return;
  }

  if (a.correctFirstTry) {
    word.ok += 1;
    const counts = word.okAfterRecentKo.map((n) => n + 1);
    word.okAfterRecentKo = counts.filter((n) => n < ERROR_AGING);
  } else {
    word.ko += 1;
    word.lastKoTs = a.ts;
    word.okAfterRecentKo.push(0);
  }
  word.koRecent = word.okAfterRecentKo.length;
  // Strict mastery and review boxes: a graced preview miss doesn't count against her.
  if (a.correctFirstTry || !graced) {
    const day = dayNumber(a.ts, opts.timeZone);
    foldMastery(word, a, day);
    foldBox(word, a.correctFirstTry, day);
  }

  if (a.correctFirstTry) skill.ok += 1;
  else skill.ko += 1;
  if (a.correctFirstTry || !graced) {
    skill.recent.push(a.correctFirstTry);
    if (skill.recent.length > MASTERY_WINDOW) skill.recent.shift();
    skill.mastery = skill.recent.filter(Boolean).length / skill.recent.length;
  }

  if (a.pair) {
    const pair = p.pairs[a.pair] ?? { ok: 0, ko: 0 };
    p.pairs[a.pair] = pair;
    if (a.correctFirstTry) pair.ok += 1;
    else pair.ko += 1;
  }
}

function pushRecent(list: number[], value: number, max: number): void {
  list.push(value);
  if (list.length > max) list.shift();
}

/** ISO 8601 week of a timestamp, in UTC, e.g. "2026-W51". */
export function isoWeek(ts: number): string {
  const d = new Date(ts);
  const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday); // the Thursday of this week decides the year
  const year = day.getUTCFullYear();
  const week = Math.ceil(((day.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}
