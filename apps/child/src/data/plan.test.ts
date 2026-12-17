import { applyAttempt, emptyProgress, type Progress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { createAttemptsRepo } from './attempts';
import { getActivePack } from './pack';
import { getLearningPlan } from './plan';
import { createSettingsRepo } from './settings';
import { attempt, dbOnce } from './testing';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1, 10);

/** Her class at M P L S T N R (8 units), set by a parent at `ts`. */
async function setup(ts = T0) {
  const source = dbOnce();
  const settings = createSettingsRepo(source);
  await settings.set('schoolUnits', {
    taught: ['m', 'p', 'l', 's', 't', 'n', 'r'],
    newest: ['r'],
    setBy: 'parent',
    ts,
  });
  return { source, settings, pack: await getActivePack(source, settings, ts) };
}

describe('getLearningPlan (S22)', () => {
  it('a class far ahead of her: consolidate the oldest unit, and remember when the gap went wide', async () => {
    const { source, settings, pack } = await setup();
    const now = T0 + DAY;
    const her = await getLearningPlan(pack, emptyProgress(), { now, source });
    expect(her.plan.mode).toBe('consolidate');
    expect(her.plan.focus).toBe('vowels');
    expect(her.frontiers.gap.length).toBeGreaterThan(3);
    expect(await settings.get('wideGapSince')).toBe(now);
    expect(her.wideGapNote).toBe(false);
    const later = await getLearningPlan(pack, emptyProgress(), { now: now + 14 * DAY, source });
    expect(later.wideGapNote).toBe(true);
    expect(later.stale).toBe(true);
  });

  it('test mode remembers nothing', async () => {
    const { source, settings, pack } = await setup();
    await getLearningPlan(pack, emptyProgress(), { now: T0, source, remember: false });
    expect(await settings.get('wideGapSince')).toBeUndefined();
  });

  it('her pace comes from her recent attempts', async () => {
    const { source, pack } = await setup();
    const attempts = createAttemptsRepo(source);
    let progress: Progress = emptyProgress();
    // Two sessions a day apart, each 2 of 5 right.
    for (const day of [0, 1])
      for (let i = 0; i < 5; i++) {
        const a = attempt({
          ts: T0 + day * DAY + i * 60_000,
          correctFirstTry: i < 2,
          itemId: `w${i}`,
        });
        progress = await attempts.add(a);
      }
    progress = applyAttempt(progress, attempt({ ts: T0 - 40 * DAY, itemId: 'old' }));
    const her = await getLearningPlan(pack, progress, { now: T0 + 2 * DAY, source });
    expect(her.plan.pace).toBe('slow');
    expect(her.plan.reasons).toContain('low-accuracy');
    expect(her.plan.newItems).toBe(1);
  });
});
