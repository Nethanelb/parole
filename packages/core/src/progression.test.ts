import { describe, expect, it } from 'vitest';
import type { PackWord } from './curriculum';
import { applyAttempt, computeProgress, emptyProgress, type Progress } from './progress';
import {
  averageLevel,
  buildCheck,
  CHECK_LENGTH,
  canMoveOn,
  checkPassed,
  checkReady,
  itemLevel,
  nextStageId,
  playPosition,
  stepItems,
  stepProgress,
} from './progression';
import { createRng } from './rng';
import {
  buildSession,
  DEFAULT_MIX,
  type GameDef,
  growPreview,
  masteredShare,
  meetNewCurrent,
  type PlannedRound,
} from './session';
import { attempt, masteredLog, position, testPack } from './testing';

const pack = testPack();

/** Folds answers for one item (true = right first try). */
function answers(results: boolean[], itemId = 'm', from: Progress = emptyProgress()): Progress {
  let p = from;
  for (const correctFirstTry of results) p = applyAttempt(p, attempt({ itemId, correctFirstTry }));
  return p;
}

/** Strictly mastered (S21): right on 3 days, with a 2-day gap. */
function mastered(ids: string[]): Progress {
  return computeProgress(ids.flatMap((id) => masteredLog(id)));
}

const items = (ids: string[], stage = 's1'): PackWord[] =>
  ids.map((id) => ({ id, stage, source: 'base' }));

describe('itemLevel (rule: 1 new → 2 after 2 right → 3 after 4; a recent miss drops one)', () => {
  it('a new item is level 1', () => {
    expect(itemLevel(emptyProgress(), 'm')).toBe(1);
    expect(itemLevel(answers([true]), 'm')).toBe(1);
  });

  it('2 right → level 2, 4 right → level 3', () => {
    expect(itemLevel(answers([true, true]), 'm')).toBe(2);
    expect(itemLevel(answers([true, true, true, true]), 'm')).toBe(3);
  });

  it('a recent miss drops one level, never below 1', () => {
    expect(itemLevel(answers([true, true, true, true, false]), 'm')).toBe(2);
    expect(itemLevel(answers([true, true, false]), 'm')).toBe(1);
    expect(itemLevel(answers([false]), 'm')).toBe(1);
  });

  it('the level comes back once the miss has aged (3 right after it)', () => {
    expect(itemLevel(answers([true, true, true, true, false, true, true, true]), 'm')).toBe(3);
  });

  it('averageLevel counts only items she has played', () => {
    const p = answers([true, true, true, true], 'a', answers([true, true], 'b'));
    expect(averageLevel(p, ['a', 'b', 'c'])).toBe(2.5);
    expect(averageLevel(p, ['c'])).toBeUndefined();
  });
});

describe('her step (rule: the class stage is a floor; passed checks move her ahead)', () => {
  it('plays at the class stage until she unlocks a later one', () => {
    expect(playPosition(pack, position('s2'), undefined).stageId).toBe('s2');
    expect(playPosition(pack, position('s2'), 's3')).toMatchObject({
      stageId: 's3',
      setBy: 'auto',
    });
  });

  it('never goes behind the class stage, and ignores unknown ids', () => {
    expect(playPosition(pack, position('s4'), 's3').stageId).toBe('s4');
    expect(playPosition(pack, position('s2'), 'nope').stageId).toBe('s2');
  });

  it('S22: a passed Sfida takes her at most one step past the class', () => {
    expect(playPosition(pack, position('s2'), 's5', 1).stageId).toBe('s3');
    expect(playPosition(pack, position('s2'), 's3', 1).stageId).toBe('s3');
    expect(playPosition(pack, position('s4'), 's3', 1).stageId).toBe('s4');
  });

  it('S22: a Sfida is offered only at gap 0 and only up to one step past the class', () => {
    expect(canMoveOn(pack, position('s2'), 's3', true, 1)).toBe(true);
    expect(canMoveOn(pack, position('s2'), 's3', false, 1)).toBe(false);
    expect(canMoveOn(pack, position('s2'), 's4', true, 1)).toBe(false);
    expect(canMoveOn(pack, position('s2'), undefined, true, 1)).toBe(false);
  });

  it('nextStageId follows curriculum order and stops after the last stage', () => {
    expect(nextStageId(pack, 's1')).toBe('s2');
    expect(nextStageId(pack, 's6')).toBeUndefined();
  });

  it('a step holds the items taught at that stage, never notebook words', () => {
    expect(stepItems(pack.words, 's2').map((w) => w.id)).not.toContain('nb0');
    expect(stepItems(pack.words, 's2')).toHaveLength(8);
  });
});

describe('check (rule: ready at ≥ 80% mastered, 5 rounds, pass with ≤ 1 miss)', () => {
  const step = items(['a', 'e', 'i', 'o', 'u']);

  it('is ready when 4 of 5 items are mastered, not 3', () => {
    expect(checkReady(mastered(['a', 'e', 'i']), step)).toBe(false);
    expect(checkReady(mastered(['a', 'e', 'i', 'o']), step)).toBe(true);
  });

  it('step progress counts mastered items against the 80% the check needs', () => {
    expect(stepProgress(mastered(['a', 'e', 'i']), step)).toEqual({
      mastered: 3,
      total: 5,
      needed: 4,
      ready: false,
    });
    expect(stepProgress(mastered(['a', 'e', 'i', 'o']), step)?.ready).toBe(true);
    expect(stepProgress(mastered([]), items(['a', 'e']))).toBeUndefined();
  });

  it('needs at least 3 items in the step', () => {
    expect(checkReady(mastered(['a', 'e']), items(['a', 'e']))).toBe(false);
  });

  it('a recent miss un-masters an item', () => {
    const p = answers([false], 'o', mastered(['a', 'e', 'i', 'o']));
    expect(checkReady(p, step)).toBe(false);
  });

  it('builds 5 check rounds: a mastered sure win first, every item before repeats, no repeat in a row', () => {
    const p = mastered(['a', 'e', 'i', 'o']);
    for (let seed = 1; seed <= 50; seed++) {
      const plan = buildCheck(step, p, createRng(seed), 'suono-lettera');
      expect(plan).toHaveLength(CHECK_LENGTH);
      expect(plan.every((r) => r.role === 'check' && r.gameId === 'suono-lettera')).toBe(true);
      expect(['a', 'e', 'i', 'o']).toContain(plan[0]?.itemId);
      expect(new Set(plan.map((r) => r.itemId)).size).toBe(5);
    }
    const three = items(['a', 'e', 'i']);
    for (let seed = 1; seed <= 50; seed++) {
      const ids = buildCheck(three, p, createRng(seed), 'suono-lettera').map((r) => r.itemId);
      expect(new Set(ids.slice(0, 3)).size).toBe(3);
      for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
    }
  });

  it('passes with at most one miss over at least 3 rounds', () => {
    expect(checkPassed([true, true, true, true, true])).toBe(true);
    expect(checkPassed([true, false, true, true, true])).toBe(true);
    expect(checkPassed([true, false, true, false, true])).toBe(false);
    expect(checkPassed([true, true])).toBe(false);
  });
});

describe('fresh items (rule: from 60% of the step mastered, a quarter of current goes to preview)', () => {
  it('leaves the mix alone below 60%', () => {
    expect(growPreview(DEFAULT_MIX, 0.5)).toEqual(DEFAULT_MIX);
  });

  it('moves a quarter of current to preview from 60%', () => {
    const mix = growPreview(DEFAULT_MIX, 0.6);
    expect(mix.current).toBeCloseTo(0.375);
    expect(mix.preview).toBeCloseTo(0.325);
    expect(mix.review).toBe(DEFAULT_MIX.review);
  });

  it('masteredShare is 0 with no items', () => {
    expect(masteredShare(mastered(['a']), [])).toBe(0);
    expect(masteredShare(mastered(['a']), items(['a', 'b']))).toBe(0.5);
  });

  it('a mostly mastered step gets more previews over 200 sessions', () => {
    const count = (p: Progress) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++)
        n += buildSession({
          pack,
          progress: p,
          position: position('s2'),
          rng: createRng(seed),
          lastSessionStruggled: false,
        }).filter((r) => r.role === 'preview').length;
      return n;
    };
    const step = stepItems(pack.words, 's2').map((w) => w.id);
    expect(count(mastered(step.slice(0, 6)))).toBeGreaterThan(count(emptyProgress()));
  });
});

describe('learn (rule: a new current item is met first; at most 2 per session)', () => {
  const r = (itemId: string, role: PlannedRound['role']): PlannedRound => ({ itemId, role });

  it('puts a meet right before an unmet current item', () => {
    const out = meetNewCurrent(
      [r('a', 'surewin'), r('b', 'current'), r('c', 'surewin')],
      emptyProgress(),
      () => true,
    );
    expect(out.map((x) => `${x.role}:${x.itemId}`)).toEqual([
      'surewin:a',
      'meet:b',
      'current:b',
      'surewin:c',
    ]);
    expect(out[1]?.gameId).toBe('meet');
  });

  it('skips met items, items without a card, and slots right after a preview or meet', () => {
    const met = applyAttempt(
      emptyProgress(),
      attempt({ itemId: 'b', role: 'meet', gameId: 'meet', skill: 'meet' }),
    );
    const plan = [r('a', 'surewin'), r('b', 'current'), r('p', 'preview'), r('c', 'current')];
    expect(meetNewCurrent(plan, met, () => true).filter((x) => x.role === 'meet')).toEqual([]);
    expect(meetNewCurrent(plan, emptyProgress(), (id) => id !== 'b').length).toBe(plan.length);
  });

  it('never presents as new an item she has already answered (S19b, parents)', () => {
    // She played "b" in a game before ever getting its meet card: it isn't new any more.
    const answered = applyAttempt(emptyProgress(), attempt({ itemId: 'b' }));
    const plan = [r('a', 'surewin'), r('b', 'current'), r('c', 'surewin')];
    expect(meetNewCurrent(plan, answered, () => true).filter((x) => x.role === 'meet')).toEqual([]);
  });

  it('never presents as new an item that teaches what she has already met (sameAs)', () => {
    // Il treno: "build:pa" and "read:pa" are both "pa".
    const sameAs = (id: string) => [
      id.startsWith('build:') ? `read:${id.slice(6)}` : `build:${id.slice(5)}`,
    ];
    const met = applyAttempt(
      emptyProgress(),
      attempt({ itemId: 'build:pa', role: 'meet', gameId: 'meet', skill: 'meet' }),
    );
    const plan = [r('a', 'surewin'), r('read:pa', 'current'), r('c', 'surewin')];
    expect(meetNewCurrent(plan, met, () => true, sameAs).filter((x) => x.role === 'meet')).toEqual(
      [],
    );
    // Both kinds new in one session: one meet card, not two.
    const both = [
      r('a', 'surewin'),
      r('build:pa', 'current'),
      r('x', 'current'),
      r('read:pa', 'current'),
    ];
    const out = meetNewCurrent(both, emptyProgress(), () => true, sameAs);
    const meets = out.filter((x) => x.role === 'meet').map((x) => x.itemId);
    expect(meets).toContain('build:pa');
    expect(meets).not.toContain('read:pa');
  });

  it('adds at most 2 meets, never before the first round', () => {
    const plan = ['a', 'b', 'c', 'd', 'e'].map((id) => r(id, 'current'));
    const out = meetNewCurrent(plan, emptyProgress(), () => true);
    expect(out.filter((x) => x.role === 'meet')).toHaveLength(2);
    expect(out[0]?.role).toBe('current');
  });

  it('buildSession only adds them with meetNew, and keeps the confidence rules', () => {
    const base = {
      pack,
      progress: emptyProgress(),
      position: position('s2'),
      lastSessionStruggled: false,
    };
    for (let seed = 1; seed <= 100; seed++) {
      const off = buildSession({ ...base, rng: createRng(seed) });
      const on = buildSession({ ...base, rng: createRng(seed), meetNew: true });
      expect(on.filter((x) => x.role !== 'meet')).toEqual(off.filter((x) => x.role !== 'meet'));
      expect(on[0]?.role).toBe('surewin');
      expect(on.at(-1)?.role).toBe('surewin');
      for (let i = 1; i < on.length; i++) {
        const pc = (x?: PlannedRound) => x?.role === 'meet' || x?.role === 'preview';
        expect(pc(on[i - 1]) && pc(on[i])).toBe(false);
      }
    }
  });

  it('custom games only meet new items when they allow preview', () => {
    const letters: GameDef = {
      id: 'suono-lettera',
      allowsPreview: true,
      itemsFrom: 'custom',
      eligible: () => items(['a', 'e', 'i', 'o', 'u']),
    };
    const input = {
      pack,
      progress: emptyProgress(),
      position: position('s1'),
      lastSessionStruggled: false,
      meetNew: true,
    };
    const on = buildSession({ ...input, game: letters, rng: createRng(3) });
    expect(on.some((x) => x.role === 'meet')).toBe(true);
    const off = buildSession({
      ...input,
      game: { ...letters, allowsPreview: false },
      rng: createRng(3),
    });
    expect(off.some((x) => x.role === 'meet')).toBe(false);
  });
});
