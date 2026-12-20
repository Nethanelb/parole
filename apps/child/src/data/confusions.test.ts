import { applyAttempt, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { createAttemptsRepo } from './attempts';
import { getConfusions } from './confusions';
import { getActivePack } from './pack';
import { createSettingsRepo } from './settings';
import { attempt, dbOnce } from './testing';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1, 10);

async function setup(taught: string[]) {
  const source = dbOnce();
  const settings = createSettingsRepo(source);
  await settings.set('schoolUnits', { taught, newest: [], setBy: 'parent', ts: T0 });
  return { source, pack: await getActivePack(source, settings, T0) };
}

const swap = (d: number) =>
  attempt({
    ts: T0 + d * DAY,
    gameId: 'che-lettera',
    skill: 'letter-confusion',
    itemId: 'pera',
    pair: 'B/P',
    correctFirstTry: false,
    wrongChoice: 'b',
  });

describe('getConfusions (S23)', () => {
  it('flags a P/B swap on 2 days once the class has taught both letters', async () => {
    const { source, pack } = await setup(['vowels', 'm', 'p', 'l', 'b']);
    const repo = createAttemptsRepo(source);
    await repo.add(swap(0));
    await repo.add(swap(1));
    const her = await getConfusions(pack, emptyProgress(), [], { now: T0 + 2 * DAY, source });
    expect(her.flags.map((f) => f.pair)).toEqual(['B/P']);
    // Neither letter is secure yet: practise each alone first.
    expect([...her.plan.boost].sort()).toEqual(['sound:b', 'sound:p']);
    expect(her.plan.contrast).toEqual([]);
  });

  it('holds back B while D and B are both new (D comes first in her class)', async () => {
    const { source, pack } = await setup(['vowels', 'm', 'p', 'l', 's', 't', 'n', 'r', 'd', 'b']);
    // P and T are met (else T/D would hold D back too, until T is met).
    const met = [attempt({ itemId: 'sound:p' }), attempt({ itemId: 'sound:t' })].reduce(
      (p, a) => applyAttempt(p, a),
      emptyProgress(),
    );
    const her = await getConfusions(pack, met, ['sound:b', 'sound:d', 'sound:p', 'sound:t'], {
      now: T0,
      source,
    });
    expect(her.held.has('sound:b')).toBe(true);
    expect(her.held.has('sound:d')).toBe(false);
    expect(her.held.has('banana')).toBe(true);
    expect(her.held.has('dado')).toBe(false);
  });
});
