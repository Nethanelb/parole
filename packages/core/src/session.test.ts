import { describe, expect, it } from 'vitest';
import type { PackWord } from './curriculum';
import { computeProgress, emptyProgress, type Progress } from './progress';
import { createRng } from './rng';
import {
  arrangeRounds,
  buildCustomSession,
  buildSession,
  type CustomItem,
  DEFAULT_MIX,
  effectiveMix,
  type GameDef,
  isMastered,
  type PlannedRound,
  pickSureWins,
  planPreview,
  type SessionInput,
  splitCounts,
} from './session';
import { attempt, position, testPack } from './testing';
import type { Attempt } from './types';

const pack = testPack();
const word = (id: string): PackWord => ({ id, stage: 's1', source: 'base' });
const isPreviewClass = (r: PlannedRound) => r.role === 'preview' || r.role === 'meet';

/** Mastered: 2 right answers. Errors: 2 misses (recent). Met: one meet round. */
function learner(opts: { mastered?: string[]; errors?: string[]; met?: string[] }): Progress {
  const log: Attempt[] = [];
  for (const id of opts.mastered ?? []) log.push(attempt({ itemId: id }), attempt({ itemId: id }));
  for (const id of opts.errors ?? [])
    log.push(
      attempt({ itemId: id, correctFirstTry: false }),
      attempt({ itemId: id, correctFirstTry: false }),
    );
  for (const id of opts.met ?? [])
    log.push(attempt({ itemId: id, role: 'meet', gameId: 'meet', skill: 'meet' }));
  return computeProgress(log);
}

const regular = learner({
  mastered: ['s1w0', 's1w1', 's1w2', 's2w0', 's2w1', 's3w7'],
  errors: ['s1w5', 's2w3', 's2w4', 's1w6'],
  met: ['s4w0', 's4w1'],
});

function build(over: Partial<SessionInput> = {}, seed = 1): PlannedRound[] {
  return buildSession({
    pack,
    progress: regular,
    position: position('s3'),
    rng: createRng(seed),
    lastSessionStruggled: false,
    ...over,
  });
}

/** Checks every rule that holds for any session; `length` counts scored (non-meet) rounds. */
function expectValid(plan: PlannedRound[], length = 6): void {
  expect(plan.filter((r) => r.role !== 'meet')).toHaveLength(length);
  expect(plan[0]?.role).toBe('surewin');
  expect(plan[plan.length - 1]?.role).toBe('surewin');
  for (let i = 1; i < plan.length; i++) {
    expect(
      isPreviewClass(plan[i - 1] as PlannedRound) && isPreviewClass(plan[i] as PlannedRound),
    ).toBe(false);
  }
  // No duplicates, except a meet and its preview round.
  const scored = plan.filter((r) => r.role !== 'meet').map((r) => r.itemId);
  expect(new Set(scored).size).toBe(scored.length);
  for (const [i, r] of plan.entries()) {
    if (r.role !== 'meet') continue;
    expect(r.gameId).toBe('meet');
    expect(plan.findIndex((x) => x.role === 'preview' && x.itemId === r.itemId)).toBeGreaterThan(
      i + 1,
    );
  }
}

/** Distinct items per mix role in the middle rounds (a meet and its preview are one item). */
function itemsByRole(plan: PlannedRound[]): Record<'current' | 'review' | 'preview', number> {
  const middle = plan.slice(1, -1);
  return {
    current: middle.filter((r) => r.role === 'current').length,
    review: middle.filter((r) => r.role === 'review').length,
    preview: new Set(middle.filter(isPreviewClass).map((r) => r.itemId)).size,
  };
}

describe('isMastered', () => {
  it('needs 2 first-try right answers and no recent error', () => {
    expect(isMastered(regular, 's1w0')).toBe(true);
    expect(isMastered(regular, 's1w5')).toBe(false);
    expect(isMastered(emptyProgress(), 's1w0')).toBe(false);
    const p = computeProgress([
      attempt({ itemId: 'x' }),
      attempt({ itemId: 'x' }),
      attempt({ itemId: 'x', correctFirstTry: false }),
    ]);
    expect(isMastered(p, 'x')).toBe(false);
  });
});

describe('rule: start and end on a sure win', () => {
  it('picks mastered words first', () => {
    const ids = pickSureWins([word('a'), word('b'), word('c')], [word('z')], createRng(1));
    expect(ids).toHaveLength(2);
    expect(ids.every((id) => ['a', 'b', 'c'].includes(id))).toBe(true);
  });

  it('falls back to the easiest words, in the given order', () => {
    expect(pickSureWins([word('a')], [word('a'), word('y'), word('z')], createRng(1))).toEqual([
      'a',
      'y',
    ]);
    expect(pickSureWins([], [word('y'), word('z')], createRng(1))).toEqual(['y', 'z']);
  });

  it('plans mastered words as the first and last rounds', () => {
    const mastered = new Set(['s1w0', 's1w1', 's1w2', 's2w0', 's2w1', 's3w7']);
    for (let seed = 1; seed <= 20; seed++) {
      const plan = build({}, seed);
      expect(mastered.has(plan[0]?.itemId as string)).toBe(true);
      expect(mastered.has(plan.at(-1)?.itemId as string)).toBe(true);
    }
  });

  it('a brand-new learner gets the easiest current words (notebook misspellings are not easy)', () => {
    const plan = build({ progress: emptyProgress(), hard: new Set(['nb0', 'nb1', 'nb2']) });
    expect(plan[0]?.itemId).toMatch(/^s3w/);
    expect(plan.at(-1)?.itemId).toMatch(/^s3w/);
  });
});

describe('rule: a preview word is met before it is played', () => {
  it('an unmet word gets a meet round, then a preview round', () => {
    const plan = planPreview([word('new')], 1, 2, emptyProgress(), createRng(1), 'quale-parola');
    expect(plan.rounds).toEqual([
      { itemId: 'new', role: 'meet', gameId: 'meet' },
      { itemId: 'new', role: 'preview', gameId: 'quale-parola' },
    ]);
    expect(plan.words).toEqual(['new']);
  });

  it('a met word is a single preview round', () => {
    const p = learner({ met: ['old'] });
    expect(planPreview([word('old')], 1, 2, p, createRng(1)).rounds).toEqual([
      { itemId: 'old', role: 'preview' },
    ]);
  });

  it('keeps to the word budget', () => {
    const p = learner({ met: ['m1', 'm2', 'm3'] });
    const pool = ['m1', 'm2', 'm3', 'n1', 'n2'].map(word);
    for (let seed = 1; seed <= 30; seed++)
      expect(planPreview(pool, 2, 9, p, createRng(seed)).words).toHaveLength(2);
    expect(planPreview(pool, 0, 9, p, createRng(1)).rounds).toEqual([]);
  });

  it('skips words whose rounds would not fit between the other middle rounds', () => {
    // 2 middle rounds: 1 preview word leaves 1 other round = 2 gaps, enough for meet + preview.
    expect(planPreview([word('n1')], 1, 2, emptyProgress(), createRng(1)).rounds).toHaveLength(2);
    // 1 middle round: 0 other rounds = 1 gap, only a met word fits.
    expect(planPreview([word('n1')], 1, 1, emptyProgress(), createRng(1)).rounds).toEqual([]);
    const met = learner({ met: ['m1'] });
    expect(planPreview([word('n1'), word('m1')], 1, 1, met, createRng(1)).words).toEqual(['m1']);
  });

  it('meets come before every preview round in buildSession', () => {
    for (let seed = 1; seed <= 50; seed++) expectValid(build({ progress: emptyProgress() }, seed));
  });
});

describe('rule: never 2 preview or meet rounds in a row', () => {
  const sw = (id: string): PlannedRound => ({ itemId: id, role: 'surewin' });
  const cur = (id: string): PlannedRound => ({ itemId: id, role: 'current' });
  const seq: PlannedRound[] = [
    { itemId: 'p1', role: 'meet', gameId: 'meet' },
    { itemId: 'p2', role: 'meet', gameId: 'meet' },
    { itemId: 'p1', role: 'preview' },
    { itemId: 'p2', role: 'preview' },
  ];

  it('spreads preview rounds into gaps, keeping their order', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const plan = arrangeRounds(
        [sw('a'), sw('b')],
        [cur('c1'), cur('c2'), cur('c3')],
        seq,
        createRng(seed),
      );
      expectValid(plan, 7);
      expect(plan.filter(isPreviewClass)).toEqual(seq);
    }
  });

  it('drops whole preview words when there are too few gaps', () => {
    const plan = arrangeRounds([sw('a'), sw('b')], [cur('c1')], seq, createRng(1));
    expect(plan.filter(isPreviewClass)).toEqual([seq[0], seq[2]]);
    expectValid(plan, 4);
  });
});

describe('rule: a struggling session halves the preview share', () => {
  it('moves half of preview to current', () => {
    expect(effectiveMix(DEFAULT_MIX, false)).toEqual(DEFAULT_MIX);
    const m = effectiveMix(DEFAULT_MIX, true);
    expect(m.preview).toBeCloseTo(0.1);
    expect(m.current).toBeCloseTo(0.6);
    expect(m.review).toBeCloseTo(0.3);
  });

  it('a struggling learner gets fewer previews over 200 sessions', () => {
    let normal = 0;
    let struggling = 0;
    for (let seed = 1; seed <= 200; seed++) {
      normal += itemsByRole(build({}, seed)).preview;
      struggling += itemsByRole(build({ lastSessionStruggled: true }, seed)).preview;
    }
    expect(struggling).toBeLessThan(normal * 0.75);
  });
});

describe('rule: hit the mix within 1 item; empty pools give their share to current', () => {
  const all = { current: 10, review: 10, preview: 10 };

  it('stays within 1 of each exact share and adds up', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const c = splitCounts(DEFAULT_MIX, 4, all, createRng(seed));
      expect(c.current + c.review + c.preview).toBe(4);
      expect(Math.abs(c.current - 2)).toBeLessThanOrEqual(1);
      expect(Math.abs(c.review - 1.2)).toBeLessThanOrEqual(1);
      expect(Math.abs(c.preview - 0.8)).toBeLessThanOrEqual(1);
    }
  });

  it('matches the mix on average', () => {
    const sum = { current: 0, review: 0, preview: 0 };
    for (let seed = 1; seed <= 1000; seed++) {
      const c = splitCounts(DEFAULT_MIX, 4, all, createRng(seed));
      sum.current += c.current;
      sum.review += c.review;
      sum.preview += c.preview;
    }
    expect(sum.current / 1000).toBeCloseTo(2, 1);
    expect(sum.review / 1000).toBeCloseTo(1.2, 1);
    expect(sum.preview / 1000).toBeCloseTo(0.8, 1);
  });

  it('gives an empty pool share to current', () => {
    expect(
      splitCounts(DEFAULT_MIX, 4, { current: 10, review: 0, preview: 0 }, createRng(1)),
    ).toEqual({
      current: 4,
      review: 0,
      preview: 0,
    });
    const plan = build({ position: position('s6') }); // nothing after s6
    expect(plan.some(isPreviewClass)).toBe(false);
    expect(plan).toHaveLength(6);
  });

  it('200 seeded sessions keep to the mix within 1 item', () => {
    const sum = { current: 0, review: 0, preview: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      const plan = build({}, seed);
      expectValid(plan);
      const n = itemsByRole(plan);
      expect(Math.abs(n.current - 2)).toBeLessThanOrEqual(1);
      expect(Math.abs(n.review - 1.2)).toBeLessThanOrEqual(1);
      expect(Math.abs(n.preview - 0.8)).toBeLessThanOrEqual(1);
      sum.current += n.current;
      sum.review += n.review;
      sum.preview += n.preview;
    }
    expect(sum.review / 200).toBeCloseTo(1.2, 0);
    expect(sum.preview / 200).toBeGreaterThan(0.5);
    expect(sum.current / 200).toBeCloseTo(2, 0);
  });
});

describe('rule: only eligible items, no duplicates', () => {
  const evensOnly: GameDef = {
    id: 'una-o-due',
    eligible: (items) => items.filter((w) => /[02468]$/.test(w.id)),
    allowsPreview: true,
  };

  it('uses only the words the game accepts, and tags rounds with the game', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = build({ game: evensOnly }, seed);
      expectValid(plan);
      for (const r of plan) {
        expect(r.itemId).toMatch(/[02468]$/);
        expect(r.gameId).toBe(r.role === 'meet' ? 'meet' : 'una-o-due');
      }
    }
  });

  it('a game that does not allow previews gets none', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = build({ game: { ...evensOnly, allowsPreview: false } }, seed);
      expect(plan.some(isPreviewClass)).toBe(false);
      expect(plan).toHaveLength(6);
    }
  });

  it('without a game, rounds have no game id except meets', () => {
    for (const r of build()) expect(r.gameId).toBe(r.role === 'meet' ? 'meet' : undefined);
  });
});

describe('buildSession: simulated learners', () => {
  it('every session begins and ends with surewin', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const plan = build({}, seed);
      expect(plan[0]?.role).toBe('surewin');
      expect(plan.at(-1)?.role).toBe('surewin');
    }
  });

  it('a brand-new learner still gets a valid session', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = build({ progress: emptyProgress(), position: position('s1') }, seed);
      expectValid(plan);
      expect(plan.some((r) => r.role === 'review')).toBe(false);
    }
  });

  it('weights hard and missed words into review', () => {
    let hits = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const ids = build({}, seed)
        .filter((r) => r.role === 'review')
        .map((r) => r.itemId);
      hits += ids.filter((id) => ['s1w5', 's2w3', 's2w4', 's1w6'].includes(id)).length;
      expect(ids.length).toBeGreaterThan(0);
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('is deterministic for a seed', () => {
    expect(build({}, 7)).toEqual(build({}, 7));
  });

  it('a tiny pack gives a shorter but still valid session', () => {
    const tiny = { words: [word('a'), word('b'), word('c')], curriculum: [{ id: 's1', order: 1 }] };
    const plan = buildSession({
      pack: tiny,
      progress: emptyProgress(),
      position: position('s1'),
      rng: createRng(1),
      lastSessionStruggled: false,
    });
    expectValid(plan, 3);
  });
});

describe('rule: custom items (itemsFrom: custom)', () => {
  const letters = ['b', 'd', 'p', 'q'];
  const items: CustomItem[] = letters.flatMap((l) =>
    ['see', 'hear'].map((kind) => ({ id: `${kind}:${l}`, stage: null, source: 'base', kind })),
  );
  const bdpq: GameDef = {
    id: 'bdpq',
    eligible: () => items,
    allowsPreview: false,
    itemsFrom: 'custom',
    sessionLength: 8,
  };
  const kind = (r: PlannedRound | undefined) => r?.itemId.split(':')[0];

  it("plays the game's own items, not words, for sessionLength rounds", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = build({ game: bdpq }, seed);
      expect(plan).toHaveLength(8);
      for (const r of plan) {
        expect(items.map((i) => i.id)).toContain(r.itemId);
        expect(r.gameId).toBe('bdpq');
        expect(['surewin', 'current']).toContain(r.role);
      }
    }
  });

  it('starts and ends with a sure win, and has no meet or preview rounds', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = build({ game: bdpq }, seed);
      expect(plan[0]?.role).toBe('surewin');
      expect(plan.at(-1)?.role).toBe('surewin');
      expect(plan.some(isPreviewClass)).toBe(false);
    }
  });

  it('alternates kinds', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = build({ game: bdpq }, seed);
      for (let i = 1; i < plan.length; i++) expect(kind(plan[i])).not.toBe(kind(plan[i - 1]));
    }
  });

  it('uses every item before repeating one, and never repeats in a row', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = buildCustomSession(items, {
        length: 12,
        progress: emptyProgress(),
        rng: createRng(seed),
        gameId: 'bdpq',
      });
      expect(new Set(plan.slice(0, 8).map((r) => r.itemId)).size).toBe(8);
      for (let i = 1; i < plan.length; i++) expect(plan[i]?.itemId).not.toBe(plan[i - 1]?.itemId);
    }
  });

  it('sure wins are mastered items when she has some', () => {
    const progress = learner({ mastered: ['see:b', 'hear:d'] });
    for (let seed = 1; seed <= 30; seed++) {
      const plan = build({ game: bdpq, progress }, seed);
      expect(['see:b', 'hear:d']).toContain(plan[0]?.itemId);
    }
  });

  it('items with errors come more often', () => {
    const progress = learner({ errors: ['see:q'] });
    const count = (p: Progress) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const plan = buildCustomSession(items, {
          length: 4,
          progress: p,
          rng: createRng(seed),
          gameId: 'bdpq',
        });
        n += plan.slice(1, -1).filter((r) => r.itemId === 'see:q').length;
      }
      return n;
    };
    expect(count(progress)).toBeGreaterThan(count(emptyProgress()));
  });

  it('is deterministic, and empty without items', () => {
    expect(build({ game: bdpq }, 9)).toEqual(build({ game: bdpq }, 9));
    expect(build({ game: { ...bdpq, eligible: () => [] } }, 1)).toEqual([]);
  });
  it('leaves out items whose stage she has not reached (e.g. sentences)', () => {
    const staged: CustomItem[] = ['s2', 's3', 's4', 's5'].map((stage) => ({
      id: `sent-${stage}`,
      stage,
      source: 'base',
    }));
    const reading: GameDef = { ...bdpq, id: 'leggi-trova', eligible: () => staged };
    for (let seed = 1; seed <= 30; seed++) {
      const plan = build({ game: reading, position: position('s3') }, seed);
      expect(plan).toHaveLength(8);
      expect(new Set(plan.map((r) => r.itemId))).toEqual(new Set(['sent-s2', 'sent-s3']));
    }
    expect(build({ game: reading, position: position('s1') }, 1)).toEqual([]);
  });
});

describe('rule: custom preview (a custom game with allowsPreview)', () => {
  // One letter-like item per stage letter: 3 per stage, s1…s6.
  const letters: CustomItem[] = ['s1', 's2', 's3', 's4', 's5', 's6'].flatMap((stage) =>
    [0, 1, 2].map((n) => ({ id: `sound:${stage}${n}`, stage, source: 'base' as const })),
  );
  const sounds: GameDef = {
    id: 'suono-lettera',
    eligible: () => letters,
    allowsPreview: true,
    itemsFrom: 'custom',
  };
  const stageOf = (id: string) => id.slice('sound:'.length, -1);
  const scored = (plan: PlannedRound[]) => plan.filter((r) => r.role !== 'meet');

  it('plays only reached items, plus at most one item of the next stage', () => {
    let previews = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const plan = build({ game: sounds, progress: emptyProgress() }, seed);
      expect(scored(plan)).toHaveLength(6);
      const ahead = plan.filter((r) => r.role === 'preview');
      expect(ahead.length).toBeLessThanOrEqual(1);
      for (const r of plan) {
        if (r.role === 'preview' || r.role === 'meet') expect(stageOf(r.itemId)).toBe('s4');
        else expect(['s1', 's2', 's3']).toContain(stageOf(r.itemId));
      }
      previews += ahead.length;
    }
    // The default mix gives the 4 middle rounds 0.8 of a preview on average.
    expect(previews).toBeGreaterThan(60);
    expect(previews).toBeLessThan(95);
  });

  it('meets a new item first, never right before its preview, and keeps the sure wins', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const plan = build({ game: sounds, progress: emptyProgress() }, seed);
      expect(plan[0]?.role).toBe('surewin');
      expect(plan.at(-1)?.role).toBe('surewin');
      const p = plan.findIndex((r) => r.role === 'preview');
      if (p < 0) continue;
      const m = plan.findIndex((r) => r.role === 'meet');
      expect(m).toBeGreaterThan(0);
      expect(plan[m]?.itemId).toBe(plan[p]?.itemId);
      expect(plan[m]?.gameId).toBe('meet');
      expect(p - m).toBeGreaterThanOrEqual(2);
      for (let i = 1; i < plan.length; i++)
        expect(
          isPreviewClass(plan[i] as PlannedRound) && isPreviewClass(plan[i - 1] as PlannedRound),
        ).toBe(false);
    }
  });

  it('skips the meet for an item she has met', () => {
    const met = letters.filter((l) => l.stage === 's4').map((l) => l.id);
    for (let seed = 1; seed <= 50; seed++) {
      const plan = build({ game: sounds, progress: learner({ met }) }, seed);
      expect(plan.some((r) => r.role === 'meet')).toBe(false);
      expect(plan).toHaveLength(6);
    }
  });

  it('previews less often after a session that went badly, never without allowsPreview', () => {
    const count = (over: Partial<SessionInput>) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++)
        n += build({ game: sounds, progress: emptyProgress(), ...over }, seed).filter(
          (r) => r.role === 'preview',
        ).length;
      return n;
    };
    expect(count({ lastSessionStruggled: true })).toBeLessThan(count({}));
    expect(count({ game: { ...sounds, allowsPreview: false } })).toBe(0);
  });

  it('has nothing to preview after the last stage', () => {
    const plan = build({ game: sounds, position: position('s6') }, 3);
    expect(plan.some(isPreviewClass)).toBe(false);
  });
});

describe('rule (S22): the learning plan shapes the session', () => {
  const quale: GameDef = { id: 'quale-parola', eligible: (ws) => ws.slice(), allowsPreview: true };
  const open = { previewOk: () => true, newItems: 2, slow: false };
  const s1Focus = new Set(pack.words.filter((w) => w.stage === 's1').map((w) => w.id));
  const notebook = new Set(['nb0', 'nb1', 'nb2']);

  it('consolidating: no preview, and current rounds come from the focus unit (or notebook)', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = build(
        { game: quale, focus: { ...open, previewOk: () => false, focus: s1Focus } },
        seed,
      );
      expectValid(plan);
      expect(plan.filter(isPreviewClass).filter((r) => r.role === 'preview')).toEqual([]);
      for (const r of plan.filter((x) => x.role === 'current'))
        expect(s1Focus.has(r.itemId) || notebook.has(r.itemId)).toBe(true);
    }
  });

  it('preview only uses items the plan allows', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = build(
        { game: quale, focus: { ...open, previewOk: (id) => id === 's4w5' } },
        seed,
      );
      for (const r of plan.filter((x) => x.role === 'preview')) expect(r.itemId).toBe('s4w5');
    }
  });

  it('never more new items than the plan allows, preview and new current together', () => {
    const fresh = emptyProgress();
    for (const newItems of [0, 1, 2, 3]) {
      for (let seed = 1; seed <= 30; seed++) {
        const plan = build(
          { game: quale, progress: fresh, meetNew: true, focus: { ...open, newItems } },
          seed,
        );
        expect(plan.filter((r) => r.role === 'meet').length).toBeLessThanOrEqual(newItems);
      }
    }
  });

  it('slow pace halves the preview share, like a session that went badly', () => {
    const previews = (slow: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++)
        n += build({ game: quale, focus: { ...open, slow } }, seed).filter(
          (r) => r.role === 'preview',
        ).length;
      return n;
    };
    expect(previews(true)).toBeLessThan(previews(false) * 0.75);
  });

  it('the confidence rules still win: sure wins first and last, never 2 previews in a row', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const plan = build({ game: quale, meetNew: true, focus: { ...open, newItems: 3 } }, seed);
      expect(plan[0]?.role).toBe('surewin');
      expect(plan.at(-1)?.role).toBe('surewin');
      plan.forEach((r, i) => {
        if (i > 0 && isPreviewClass(r))
          expect(isPreviewClass(plan[i - 1] as PlannedRound)).toBe(false);
      });
    }
  });

  it('custom games: the focus unit comes more often, and preview follows the plan', () => {
    const letters: CustomItem[] = ['s1', 's2', 's3', 's4'].flatMap((stage) =>
      [0, 1, 2].map((n) => ({ id: `sound:${stage}${n}`, stage, source: 'base' as const })),
    );
    const sounds: GameDef = {
      id: 'suono-lettera',
      eligible: () => letters,
      allowsPreview: true,
      itemsFrom: 'custom',
    };
    const focus = new Set(['sound:s10', 'sound:s11', 'sound:s12']);
    const count = (f?: Set<string>) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const plan = build(
          {
            game: sounds,
            progress: emptyProgress(),
            focus: { ...open, previewOk: () => !f, focus: f },
          },
          seed,
        );
        if (f) expect(plan.filter((r) => r.role === 'preview' || r.role === 'meet')).toEqual([]);
        n += plan.filter((r) => r.role === 'current' && focus.has(r.itemId)).length;
      }
      return n;
    };
    expect(count(focus)).toBeGreaterThan(count() * 1.3);
  });
});

describe('rule (S22d): earlier steps keep coming back', () => {
  it('review draws earlier words she always got right, not only missed or due ones', () => {
    // Every s1 and s2 word right twice today: none missed, none due (box 1 is due tomorrow).
    const now = Date.UTC(2026, 11, 14, 18);
    const log = pack.words
      .filter((w) => w.stage === 's1' || w.stage === 's2')
      .flatMap((w, i) => [
        attempt({ itemId: w.id, ts: Date.UTC(2026, 11, 14, 8) + i * 60_000 }),
        attempt({ itemId: w.id, ts: Date.UTC(2026, 11, 14, 9) + i * 60_000 }),
      ]);
    const progress = computeProgress(log);
    let review = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const plan = buildSession({
        pack,
        progress,
        position: position('s3'),
        rng: createRng(seed),
        lastSessionStruggled: false,
        now,
      });
      review += plan.filter((r) => r.role === 'review').length;
    }
    expect(review).toBeGreaterThan(20);
  });
});

describe('variety: the last sessions come back less (S26d)', () => {
  it('rule: items of the last sessions are drawn less often, and the session stays valid', () => {
    const s3 = pack.words.filter((w) => w.stage === 's3').map((w) => w.id);
    const recent = new Set(s3.slice(0, 4));
    const count = (focus?: { recent: ReadonlySet<string> }) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const plan = build(
          focus ? { focus: { previewOk: () => true, newItems: 2, slow: false, ...focus } } : {},
          seed,
        );
        if (focus) expectValid(plan);
        n += plan.filter((r) => r.role === 'current' && recent.has(r.itemId)).length;
      }
      return n;
    };
    expect(count({ recent })).toBeLessThan(count() * 0.6);
  });

  it('rule: sure wins skip mastered items she just played when others are mastered', () => {
    const recent = new Set(['s1w0', 's1w1', 's1w2', 's2w0']);
    for (let seed = 1; seed <= 30; seed++) {
      const plan = build(
        { focus: { previewOk: () => true, newItems: 2, slow: false, recent } },
        seed,
      );
      const sure = plan.filter((r) => r.role === 'surewin').map((r) => r.itemId);
      expect(sure.every((id) => ['s2w1', 's3w7'].includes(id))).toBe(true);
    }
  });

  it('rule: custom games draw recent items less, sure wins stay mastered', () => {
    const items = ['see:b', 'see:d', 'see:p', 'see:q'].map((id) => ({
      ...word(id),
      kind: 'see',
    }));
    const progress = learner({ mastered: ['see:b', 'see:d'] });
    let withRecent = 0;
    let without = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const opts = { length: 4, progress, rng: createRng(seed), gameId: 'bdpq' as const };
      const a = buildCustomSession(items, { ...opts, recent: new Set(['see:q', 'see:b']) });
      const b = buildCustomSession(items, { ...opts, rng: createRng(seed) });
      withRecent += a.slice(1, -1).filter((r) => r.itemId === 'see:q').length;
      without += b.slice(1, -1).filter((r) => r.itemId === 'see:q').length;
      expect(a[0]?.itemId).toBe('see:d');
    }
    expect(withRecent).toBeLessThan(without);
  });
});

describe('variety leaves what she must repeat alone (S26d)', () => {
  it('rule: hard words and the consolidated unit are not drawn less', () => {
    const s3 = pack.words.filter((w) => w.stage === 's3').map((w) => w.id);
    const target = s3[3] as string;
    const recent = new Set([target]);
    const count = (over: Partial<SessionInput>) => {
      let k = 0;
      for (let seed = 1; seed <= 200; seed++)
        k += build(over, seed).filter((r) => r.itemId === target).length;
      return k;
    };
    const focus = { previewOk: () => true, newItems: 2, slow: false };
    const hard = new Set([target]);
    expect(count({ hard, focus: { ...focus, recent } })).toBe(count({ hard, focus }));
    const unit = new Set(s3);
    expect(count({ focus: { ...focus, focus: unit, recent } })).toBe(
      count({ focus: { ...focus, focus: unit } }),
    );
  });
});
