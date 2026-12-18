/**
 * S22b: sessions with the big word bank (100+ words a unit). She answers everything right for
 * 30 sessions at the S T N step: the words keep changing (the bank is not cycled in a few),
 * each session meets at most the plan's new items, and planning stays fast.
 */
import { itemUnitsOf, loadLanguage, unitDefs, unitItems } from '@parole/content';
import {
  type Attempt,
  buildSession,
  computeProgress,
  createRng,
  frontiers,
  learningPlan,
  sessionPace,
} from '@parole/core';
import { describe, expect, it } from 'vitest';
import { findGame } from '../games/registry';

const pack = loadLanguage('it');
const order = pack.curriculum.flatMap((s) => s.units);
const items = unitItems(pack, pack.words, order);
const taught = ['vowels', 'm', 'p', 'l', 's', 't', 'n'];
const DAY = 86_400_000;
const T0 = Date.UTC(2027, 0, 4, 8);

function play(gameId: string, sessions: number) {
  const game = findGame(gameId);
  if (!game) throw new Error(gameId);
  const log: Attempt[] = [];
  const shown: string[][] = [];
  const meets: number[] = [];
  const budgets: number[] = [];
  let slowest = 0;
  for (let s = 0; s < sessions; s++) {
    const now = T0 + Math.floor(s / 3) * DAY + (s % 3) * 3_600_000;
    const progress = computeProgress(log, { timeZone: 'Europe/Rome' });
    const f = frontiers({ taught }, items, progress);
    const plan = learningPlan({
      units: unitDefs(pack),
      frontiers: f,
      pace: sessionPace(
        log.filter((a) => a.ts > now - 7 * DAY),
        progress,
      ),
      unitItems: items,
      itemUnits: itemUnitsOf(pack),
    });
    const started = performance.now();
    const rounds = buildSession({
      pack,
      progress,
      position: { stageId: 's-t-n', setBy: 'parent', ts: T0 },
      game,
      rng: createRng(s + 1),
      lastSessionStruggled: false,
      meetNew: true,
      now,
      timeZone: 'Europe/Rome',
      focus: plan.session,
    });
    slowest = Math.max(slowest, performance.now() - started);
    shown.push(rounds.filter((r) => r.role !== 'meet').map((r) => r.itemId));
    meets.push(rounds.filter((r) => r.role === 'meet').length);
    budgets.push(plan.newItems);
    rounds.forEach((r, i) => {
      log.push({
        id: `${s}-${i}`,
        deviceId: 'd',
        childId: 'c',
        ts: now + i * 30_000,
        gameId: game.id,
        skill: game.skill,
        itemId: r.itemId,
        role: r.role,
        correctFirstTry: true,
        responseMs: 2000,
        tries: 1,
        packVersion: 1,
      });
    });
  }
  return { shown, meets, budgets, slowest };
}

describe('sessions with the big word bank (S22b)', () => {
  const words = new Set(pack.words.map((w) => w.id));

  it.each(['dettato', 'costruisci-parola'])(
    '%s: 30 sessions at S T N bring many different words',
    (gameId) => {
      const { shown } = play(gameId, 30);
      const distinct = new Set(shown.flat().filter((id) => words.has(id)));
      // Measured 2026-12-18: 221 Dettato words at S T N (28 hand-made); she meets ~80 in 30
      // sessions, paced by the plan's new-item budget.
      expect(distinct.size).toBeGreaterThanOrEqual(60);
      for (const rounds of shown) expect(rounds.length).toBeGreaterThanOrEqual(6);
    },
  );

  it('each session meets at most the plan’s new items', () => {
    const { meets, budgets } = play('dettato', 30);
    meets.forEach((m, i) => {
      expect(m).toBeLessThanOrEqual(budgets[i] as number);
    });
    expect(meets.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });

  it('planning a session with ~1,000 words stays fast', () => {
    const { slowest } = play('dettato', 10);
    expect(slowest).toBeLessThan(500);
  });
});
