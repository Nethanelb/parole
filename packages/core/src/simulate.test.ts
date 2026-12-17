/**
 * Simulated learners (S21, step 6): 30 days of daily play through the real session builder, one
 * production game (Dettato) and one recognition game (Quale parola) a day. Not a model of her:
 * a check that the rules behave sensibly together.
 */
import { describe, expect, it } from 'vitest';
import type { PackWord, SessionPack } from './curriculum';
import { masteredUnits } from './mastery';
import { sessionPace } from './pace';
import { frontiers, type LearningPlan, learningPlan } from './plan';
import { applyAttempt, emptyProgress, type Progress } from './progress';
import { createRng, type Rng } from './rng';
import { buildSession, type GameDef } from './session';
import type { Attempt } from './types';
import type { UnitDef } from './units';

const ROME = 'Europe/Rome';
const DAY = 86_400_000;
/** 16:00 UTC: after school in Rome. */
const D0 = Date.UTC(2026, 0, 5, 16);

const S1 = ['mano', 'nave', 'mela', 'nido', 'sole', 'lupo', 'topo', 'pala'];
const S2 = ['rana', 'dado', 'foca', 'vaso', 'bici', 'ruota', 'dito', 'fata'];
const S3 = ['gatto', 'palla', 'casa', 'cane', 'gelato', 'cielo', 'gufo', 'cono'];
const pack: SessionPack = {
  curriculum: [
    { id: 's1', order: 1 },
    { id: 's2', order: 2 },
    { id: 's3', order: 3 },
  ],
  words: [
    ...S1.map((id) => ({ id, stage: 's1', source: 'base' as const })),
    ...S2.map((id) => ({ id, stage: 's2', source: 'base' as const })),
    ...S3.map((id) => ({ id, stage: 's3', source: 'base' as const })),
  ],
};
const UNIT_S1 = new Map([['s1', S1]]);
const all = (ws: readonly PackWord[]) => ws.slice();
const GAMES: { def: GameDef; skill: Attempt['skill'] }[] = [
  {
    def: { id: 'dettato', eligible: all, allowsPreview: false, skill: 'dictation' },
    skill: 'dictation',
  },
  {
    def: { id: 'quale-parola', eligible: all, allowsPreview: true, skill: 'minimal-pairs' },
    skill: 'minimal-pairs',
  },
];

/** Chance she gets `id` right on the first try, given how often she has answered it. */
type Learner = (id: string, answered: number, rng: Rng) => number;

const steady: Learner = (_id, n) => Math.min(0.97, 0.6 + 0.1 * n);
const fast: Learner = () => 1;
const stalled: Learner = () => 0.5;
/** Mixes up M and N: words with either letter stay hard. */
const confusesMN: Learner = (id, n) => (/[mn]/.test(id) ? 0.6 : steady(id, n, createRng(0)));

/** The three stages as units (S22), each needing the one before. */
const UNITS: UnitDef[] = ['s1', 's2', 's3'].map((id, i) => ({
  id,
  requires: i === 0 ? [] : [`s${i}`],
  defaultOrder: i + 1,
  stage: id,
}));
const UNIT_ITEMS = new Map([
  ['s1', S1],
  ['s2', S2],
  ['s3', S3],
]);
const unitOf = (id: string) => [...UNIT_ITEMS].find(([, ids]) => ids.includes(id))?.[0];

/** The plan a session would get (S22): the class has taught every stage up to `stageId`. */
function planFor(stageId: string, progress: Progress, log: readonly Attempt[]): LearningPlan {
  const taught = UNITS.filter((u) => u.id <= stageId).map((u) => u.id);
  return learningPlan({
    units: UNITS,
    frontiers: frontiers({ taught }, UNIT_ITEMS, progress),
    pace: sessionPace(log, progress),
    unitItems: UNIT_ITEMS,
    itemUnits: (id) => {
      const unit = unitOf(id);
      return unit ? UNITS.filter((u) => u.id <= unit).map((u) => u.id) : [];
    },
  });
}

interface Day {
  day: number;
  progress: Progress;
  /** The plan of the day's first session (with `planned`). */
  plan?: LearningPlan;
  /** Rounds played that day: item and role. */
  rounds: { itemId: string; role: string }[];
}

/** Plays `days` days; the class moves to s2 on `moveOn` (default never) and s3 10 days later. */
function simulate(
  learner: Learner,
  days = 30,
  moveOn = Infinity,
  seed = 7,
  planned = false,
): Day[] {
  const rng = createRng(seed);
  let progress = emptyProgress();
  const log: Attempt[] = [];
  let n = 0;
  const out: Day[] = [];
  for (let d = 0; d < days; d++) {
    const stageId = d >= moveOn + 10 ? 's3' : d >= moveOn ? 's2' : 's1';
    const rounds: Day['rounds'] = [];
    let minute = 0;
    let dayPlan: LearningPlan | undefined;
    for (const { def, skill } of GAMES) {
      const now = D0 + d * DAY + minute * 60_000;
      const learning = planned ? planFor(stageId, progress, log) : undefined;
      dayPlan ??= learning;
      const plan = buildSession({
        pack,
        progress,
        position: { stageId, setBy: 'parent', ts: D0 },
        game: def,
        rng,
        lastSessionStruggled: false,
        meetNew: true,
        now,
        timeZone: ROME,
        ...(learning ? { focus: learning.session } : {}),
      });
      for (const r of plan) {
        minute += 1;
        const answered = progress.words[r.itemId]?.appearances ?? 0;
        const right = r.role === 'meet' || rng.next() < learner(r.itemId, answered, rng);
        n += 1;
        const a: Attempt = {
          id: `x${String(n).padStart(6, '0')}`,
          deviceId: 'd',
          childId: 'c',
          ts: D0 + d * DAY + minute * 60_000,
          gameId: r.role === 'meet' ? 'meet' : def.id,
          skill: r.role === 'meet' ? 'meet' : skill,
          itemId: r.itemId,
          role: r.role,
          correctFirstTry: right,
          tries: right ? 1 : 2,
          responseMs: 1500,
          packVersion: 1,
        };
        progress = applyAttempt(progress, a, { timeZone: ROME });
        log.push(a);
        rounds.push({ itemId: r.itemId, role: r.role });
      }
      minute += 30;
    }
    out.push({ day: d, progress, rounds, ...(dayPlan ? { plan: dayPlan } : {}) });
  }
  return out;
}

const firstMasteredDay = (days: Day[]) =>
  days.find((d) => masteredUnits(d.progress, UNIT_S1).length > 0)?.day;

describe('simulated learners over 30 days', () => {
  it('a steady learner masters her first unit in about a week and a half of daily play', () => {
    // Over 20 seeds: always mastered within 30 days, never before day 3, median ≤ 12 days
    // (measured 2026-12-17: median 10, range 6–18; the 3-days + gap + 90% rule decides it).
    const days = Array.from({ length: 20 }, (_, i) =>
      firstMasteredDay(simulate(steady, 30, Infinity, i + 1)),
    );
    for (const d of days) {
      expect(d).toBeDefined();
      expect(d).toBeGreaterThanOrEqual(3);
    }
    const sorted = (days as number[]).slice().sort((x, y) => x - y);
    expect(sorted[10]).toBeLessThanOrEqual(12);
  });

  it('one day of perfect answers is never mastery, however much she plays', () => {
    const days = simulate(fast, 3);
    expect(masteredUnits(days[0]?.progress as Progress, UNIT_S1)).toEqual([]);
    expect(masteredUnits(days[1]?.progress as Progress, UNIT_S1)).toEqual([]);
    // Even the fast one needs a success after a 2-day gap: day 3 at the earliest.
    expect(firstMasteredDay(simulate(fast, 30))).toBeGreaterThanOrEqual(3);
  });

  it('a stalled learner never masters it and keeps getting review after the class moves on', () => {
    const days = simulate(stalled, 30, 10);
    expect(firstMasteredDay(days)).toBeUndefined();
    // After the class moves on (day 10), the s1 words keep coming back as review, every few days.
    const reviewDays = days
      .filter((d) => d.day >= 10)
      .filter((d) => d.rounds.some((r) => r.role === 'review' && S1.includes(r.itemId)))
      .map((d) => d.day);
    expect(reviewDays.length).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < reviewDays.length; i++)
      expect((reviewDays[i] as number) - (reviewDays[i - 1] as number)).toBeLessThanOrEqual(3);
  });

  it('one who mixes up M and N: those words get more rounds and are never called mastered', () => {
    const mn = S1.filter((w) => /[mn]/.test(w));
    const other = S1.filter((w) => !/[mn]/.test(w));
    for (const seed of [1, 2, 3, 4, 5]) {
      const days = simulate(confusesMN, 30, Infinity, seed);
      const rounds = (ids: string[]) =>
        days.flatMap((d) => d.rounds).filter((r) => r.role !== 'meet' && ids.includes(r.itemId))
          .length;
      expect(rounds(mn) / mn.length).toBeGreaterThan(rounds(other) / other.length);
      const ever = (ids: string[]) =>
        days.some((d) => masteredUnits(d.progress, new Map([['x', ids]]), 1).length > 0);
      expect(ever(mn)).toBe(false);
      expect(ever(other)).toBe(true);
    }
  });

  it('a steady learner’s old words come back on an expanding schedule once the class moves on', () => {
    const days = simulate(steady, 30, 8, 2);
    // For each s1 word, the gaps (in days) between its review rounds after day 8.
    const gaps = S1.flatMap((id) => {
      const seen = days
        .filter((d) => d.day >= 8 && d.rounds.some((r) => r.itemId === id && r.role === 'review'))
        .map((d) => d.day);
      return seen.slice(1).map((day, i) => day - (seen[i] as number));
    });
    // Old words do come back, and most returns are spaced out (not every day).
    expect(gaps.length).toBeGreaterThan(0);
    expect(gaps.filter((g) => g >= 3).length).toBeGreaterThanOrEqual(
      gaps.filter((g) => g === 1).length,
    );
  });
});

describe('simulated learners through the learning plan (S22)', () => {
  it('stalled, with the class 2 units ahead: consolidation on the oldest unit, never new words', () => {
    // The class moves to s2 on day 5 and to s3 on day 15; she never masters anything.
    const days = simulate(stalled, 25, 5, 3, true);
    for (const d of days.filter((x) => x.day >= 5)) {
      expect(d.plan?.mode).toBe('consolidate');
      expect(d.plan?.focus).toBe('s1');
      expect(d.rounds.filter((r) => r.role === 'preview')).toEqual([]);
      for (const r of d.rounds.filter((x) => x.role === 'current')) expect(S1).toContain(r.itemId);
    }
    // Her pace is slow, so at most 1 new item per session (2 games a day).
    for (const d of days.filter((x) => x.day >= 5))
      expect(d.rounds.filter((r) => r.role === 'meet').length).toBeLessThanOrEqual(2);
  });

  it('steady, with the class on s1: grows, previews only the next units, and masters s1', () => {
    const days = simulate(steady, 30, Infinity, 2, true);
    expect(days[0]?.plan?.mode).toBe('grow');
    expect(days[0]?.plan?.previewUnits).toEqual(['s2', 's3']);
    expect(firstMasteredDay(days)).toBeDefined();
    expect(days.at(-1)?.plan?.sfida).toBe(true);
  });
});
