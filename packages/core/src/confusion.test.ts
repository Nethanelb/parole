import { describe, expect, it } from 'vitest';
import {
  CLEAR_OF,
  CLEAR_RIGHT,
  type ConfusionFlag,
  confusionFlags,
  confusionPlan,
  contrastRounds,
  heldItems,
  heldLetters,
  type LetterItem,
  newLetters,
  swapOf,
} from './confusion';
import type { LanguageRules } from './lang';
import { computeProgress, emptyProgress } from './progress';
import { createRng } from './rng';
import {
  addContrast,
  buildCustomSession,
  buildSession,
  type GameDef,
  type PlannedRound,
} from './session';
import { attempt, position, testPack } from './testing';

const cfg: LanguageRules = {
  vowels: ['a', 'e', 'i', 'o', 'u'],
  confusablePairs: [
    ['p', 'b'],
    ['d', 'b'],
  ],
  confusionKinds: { 'B/P': 'voicing', 'B/D': 'mirror', 'D/T': 'voicing', 'M/N': 'other' },
};
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1, 10);
const taught = new Set(['p', 'b', 'd', 't', 'm', 'n']);
const tz = 'Europe/Rome';

/** A P/B swap in Che lettera on day `d` (she picked b for a p word). */
const pbSwap = (d: number, h = 0) =>
  attempt({
    gameId: 'che-lettera',
    itemId: 'pera',
    pair: 'B/P',
    correctFirstTry: false,
    wrongChoice: 'b',
    ts: T0 + d * DAY + h * 3_600_000,
  });
const pbRight = (d: number, h = 0) =>
  attempt({ gameId: 'che-lettera', itemId: 'pera', pair: 'B/P', ts: T0 + d * DAY + h * 3_600_000 });

describe('swapOf', () => {
  it('a round testing a pair: her choice was the other letter', () => {
    expect(swapOf(pbSwap(0), cfg)).toBe('B/P');
    // A third letter (level 3) is not this pair's swap.
    expect(swapOf({ ...pbSwap(0), wrongChoice: 'l' }, cfg)).toBeUndefined();
    expect(swapOf(pbRight(0), cfg)).toBeUndefined();
  });

  it('a contrast round: the other spelling', () => {
    expect(swapOf({ ...pbSwap(0), wrongChoice: 'bera' }, cfg)).toBe('B/P');
  });

  it('a spelling with one letter swapped for its partner (Dettato)', () => {
    const textOf = (id: string) => (id === 'pera' ? 'pera' : undefined);
    const a = attempt({ gameId: 'dettato', itemId: 'pera', correctFirstTry: false });
    expect(swapOf({ ...a, wrongChoice: 'bera' }, cfg, textOf)).toBe('B/P');
    expect(swapOf({ ...a, wrongChoice: 'bena' }, cfg, textOf)).toBeUndefined();
    expect(swapOf({ ...a, wrongChoice: 'pena' }, cfg, textOf)).toBeUndefined();
    expect(swapOf({ ...a, wrongChoice: 'bera' }, cfg)).toBeUndefined();
  });

  it('pairs with no kind are not swaps', () => {
    expect(swapOf({ ...pbSwap(0), pair: 'L/R', wrongChoice: 'r' }, cfg)).toBeUndefined();
  });
});

describe('rule: a pair is flagged after swaps on 2 different days', () => {
  const flags = (log: Parameters<typeof confusionFlags>[0], letters = taught) =>
    confusionFlags(log, { cfg, taught: letters, timeZone: tz });

  it('two swaps on one day are not enough; on two days they are', () => {
    expect(flags([pbSwap(0), pbSwap(0, 2)])).toEqual([]);
    const [f] = flags([pbSwap(0), pbSwap(0, 2), pbSwap(2)]);
    expect(f).toMatchObject({ pair: 'B/P', kind: 'voicing', days: 2, swaps: 3 });
  });

  it('only when her class has taught both letters', () => {
    expect(flags([pbSwap(0), pbSwap(1)], new Set(['p']))).toEqual([]);
  });

  it('mirror swaps are flagged on their own, never as a sound swap', () => {
    const bd = (d: number) =>
      attempt({
        gameId: 'bdpq',
        itemId: 'word:b',
        pair: 'B/D',
        correctFirstTry: false,
        wrongChoice: 'd',
        ts: T0 + d * DAY,
      });
    const out = flags([bd(0), bd(1), pbSwap(0)]);
    expect(out.map((f) => [f.pair, f.kind])).toEqual([['B/D', 'mirror']]);
  });

  it(`clears at ${CLEAR_RIGHT} of the last ${CLEAR_OF} right first try, on 2 days`, () => {
    const swaps = [pbSwap(0), pbSwap(1)];
    const sameDay = Array.from({ length: CLEAR_OF }, (_, i) => pbRight(2, i));
    expect(flags([...swaps, ...sameDay])).toHaveLength(1);
    const twoDays = Array.from({ length: CLEAR_OF }, (_, i) => pbRight(2 + (i % 2), i));
    expect(flags([...swaps, ...twoDays])).toEqual([]);
    // One slip in the 6 still clears; two don't.
    const oneSlip = [...twoDays.slice(0, 5), pbSwap(3, 9)];
    expect(flags([...swaps, ...oneSlip])).toEqual([]);
    const twoSlips = [...twoDays.slice(0, 4), pbSwap(3, 8), pbSwap(3, 9)];
    expect(flags([...swaps, ...twoSlips])).toHaveLength(1);
  });

  it('after clearing, it comes back only with swaps on 2 more days', () => {
    const cleared = [
      pbSwap(0),
      pbSwap(1),
      ...Array.from({ length: CLEAR_OF }, (_, i) => pbRight(2 + (i % 2), i)),
    ];
    expect(flags([...cleared, pbSwap(5)])).toEqual([]);
    expect(flags([...cleared, pbSwap(5), pbSwap(6)])).toMatchObject([{ pair: 'B/P', days: 2 }]);
  });

  it('reads the log in time order, whatever order it comes in', () => {
    const log = [
      pbSwap(0),
      pbSwap(1),
      ...Array.from({ length: 6 }, (_, i) => pbRight(2 + (i % 2), i)),
    ];
    expect(flags([...log].reverse())).toEqual([]);
  });
});

describe('rule: a flagged voicing pair is secured letter by letter, then contrasted', () => {
  const flag: ConfusionFlag = { pair: 'B/P', kind: 'voicing', days: 2, swaps: 2, lastTs: T0 };
  const letterItem = (l: string) => `sound:${l}`;
  const secure = (...ids: string[]) =>
    computeProgress(ids.flatMap((itemId) => [attempt({ itemId }), attempt({ itemId })]));

  it('while a letter is not secure: boost it, no contrast yet', () => {
    const plan = confusionPlan([flag], secure('sound:p'), letterItem);
    expect([...plan.boost]).toEqual(['sound:b']);
    expect(plan.contrast).toEqual([]);
  });

  it('both letters secure: contrast rounds', () => {
    const plan = confusionPlan([flag], secure('sound:p', 'sound:b'), letterItem);
    expect(plan.boost.size).toBe(0);
    expect(plan.contrast).toEqual(['B/P']);
  });

  it('a mirror flag keeps its letters in capitals; other pairs change nothing', () => {
    const mirror: ConfusionFlag = { ...flag, pair: 'B/D', kind: 'mirror' };
    const other: ConfusionFlag = { ...flag, pair: 'M/N', kind: 'other' };
    const plan = confusionPlan([mirror, other], emptyProgress(), letterItem);
    expect([...plan.capitals].sort()).toEqual(['b', 'd']);
    expect(plan.boost.size + plan.contrast.length).toBe(0);
  });

  it('1 contrast round to at least 3 known', () => {
    expect(contrastRounds(6)).toBe(1);
    expect(contrastRounds(8)).toBe(2);
    expect(contrastRounds(3)).toBe(0);
  });
});

describe('rule: never both letters of a pair new in one session', () => {
  // s4 words teach d (s4w0–3) or b (s4w4–7); p is met already (s1 words).
  const pack = testPack();
  const lettersOf = (id: string): string[] => {
    if (id.startsWith('s4w')) return Number(id.slice(3)) < 4 ? ['d'] : ['b'];
    if (id.startsWith('s1w')) return ['p'];
    return [];
  };
  const items: LetterItem[] = pack.words.map((w) => ({ id: w.id, letters: lettersOf(w.id) }));
  const order = (l: string) => ({ p: 1, d: 2, b: 3 })[l] ?? 9;
  const p1 = computeProgress([attempt({ itemId: 's1w0' }), attempt({ itemId: 's1w1' })]);

  it('new letters are those no met item teaches', () => {
    expect([...newLetters(items, p1)].sort()).toEqual(['b', 'd']);
  });

  it('the later letter in her class order is held back', () => {
    expect([...heldLetters(cfg, (l) => l === 'b' || l === 'd', order)]).toEqual(['b']);
    // P is met, so B/P doesn't hold anything; D/T: t is not new.
    expect([...heldLetters(cfg, (l) => l === 'b', order)]).toEqual([]);
    const held = heldItems(items, p1, cfg, order);
    expect([...held].sort()).toEqual(['s4w4', 's4w5', 's4w6', 's4w7']);
  });

  it('once one letter has been met, the other is free', () => {
    const met = computeProgress([
      attempt({ itemId: 's1w0' }),
      attempt({ itemId: 's4w0', role: 'meet', gameId: 'meet', skill: 'meet' }),
    ]);
    expect(heldItems(items, met, cfg, order).size).toBe(0);
  });

  it('buildSession never meets or previews a held item, so b and d are never both met new', () => {
    const game: GameDef = { id: 'quale-parola', eligible: (ws) => ws.slice(), allowsPreview: true };
    const held = heldItems(items, p1, cfg, order);
    for (let seed = 1; seed <= 100; seed++) {
      const plan = buildSession({
        pack,
        progress: p1,
        position: position('s3'),
        rng: createRng(seed),
        lastSessionStruggled: false,
        game,
        meetNew: true,
        focus: { previewOk: () => true, newItems: 2, slow: false, held },
      });
      const introduced = plan.filter((r) => r.role === 'meet' || r.role === 'preview');
      expect(introduced.length).toBeGreaterThan(0);
      for (const r of introduced) expect(held.has(r.itemId)).toBe(false);
      const fresh = new Set(introduced.flatMap((r) => lettersOf(r.itemId)));
      expect(fresh.has('b') && fresh.has('d')).toBe(false);
      // The session keeps its length: held words can still be played.
      expect(plan.filter((r) => r.role !== 'meet')).toHaveLength(6);
    }
    // At the step that teaches them, held words still play, without a meet card.
    for (let seed = 1; seed <= 30; seed++) {
      const plan = buildSession({
        pack,
        progress: p1,
        position: position('s4'),
        rng: createRng(seed),
        lastSessionStruggled: false,
        game,
        meetNew: true,
        focus: { previewOk: () => true, newItems: 2, slow: false, held },
      });
      for (const r of plan.filter((x) => x.role === 'meet')) expect(held.has(r.itemId)).toBe(false);
    }
  });

  it('custom games leave held items out too', () => {
    const letters: GameDef = {
      id: 'suono-lettera',
      itemsFrom: 'custom',
      allowsPreview: true,
      eligible: () => [
        { id: 'sound:p', stage: 's1', source: 'base' },
        { id: 'sound:d', stage: 's2', source: 'base' },
        { id: 'sound:b', stage: 's2', source: 'base' },
      ],
    };
    for (let seed = 1; seed <= 30; seed++) {
      const plan = buildSession({
        pack,
        progress: emptyProgress(),
        position: position('s2'),
        rng: createRng(seed),
        lastSessionStruggled: false,
        game: letters,
        meetNew: true,
        focus: { previewOk: () => true, newItems: 2, slow: false, held: new Set(['sound:b']) },
      });
      expect(plan.some((r) => r.itemId === 'sound:b')).toBe(false);
    }
  });
});

describe('rule: contrast rounds', () => {
  const pack = testPack();
  const game: GameDef = { id: 'quale-parola', eligible: (ws) => ws.slice(), allowsPreview: true };
  const contrast = new Map([
    ['s1w3', 'B/P'],
    ['s1w4', 'B/P'],
    ['s2w5', 'B/P'],
  ]);

  it('1 per 6-round session, in the middle, as a current round marked with its pair', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = buildSession({
        pack,
        progress: emptyProgress(),
        position: position('s3'),
        rng: createRng(seed),
        lastSessionStruggled: false,
        game,
        focus: { previewOk: () => true, newItems: 2, slow: false, contrast },
      });
      const scored = plan.filter((r) => r.role !== 'meet');
      const c = plan.filter((r) => r.contrast);
      expect(c).toHaveLength(1);
      expect(c[0]?.role).toBe('current');
      expect(c[0]?.contrast).toBe('B/P');
      expect(contrast.has(c[0]?.itemId ?? '')).toBe(true);
      expect(scored[0]?.contrast).toBeUndefined();
      expect(scored.at(-1)?.contrast).toBeUndefined();
      expect(new Set(plan.filter((r) => r.role !== 'meet').map((r) => r.itemId)).size).toBe(6);
    }
  });

  it('never two side by side, never in place of a meet or a preview', () => {
    const rounds: PlannedRound[] = [
      { itemId: 'a', role: 'surewin' },
      { itemId: 'b', role: 'current' },
      { itemId: 'c', role: 'meet' },
      { itemId: 'c', role: 'preview' },
      { itemId: 'd', role: 'review' },
      { itemId: 'e', role: 'current' },
      { itemId: 'f', role: 'current' },
      { itemId: 'g', role: 'surewin' },
    ];
    for (let seed = 1; seed <= 30; seed++) {
      const out = addContrast(rounds, contrast, 8, createRng(seed), () => 1);
      const at = out.flatMap((r, i) => (r.contrast ? [i] : []));
      expect(at).toHaveLength(2);
      expect((at[1] as number) - (at[0] as number)).toBeGreaterThan(1);
      for (const i of at) expect(['current', 'review']).toContain(rounds[i]?.role);
    }
  });
});

describe('rule: mirror letters are never in back-to-back rounds', () => {
  const items = ['b', 'd', 'p', 'q'].flatMap((l) =>
    ['word', 'hear'].map((kind) => ({
      id: `${kind}:${l}`,
      stage: null,
      source: 'base' as const,
      kind,
    })),
  );
  const mirror = (a: string, b: string) => {
    const pair = [a.slice(-1), b.slice(-1)].sort().join('');
    return pair === 'bd' || pair === 'pq';
  };
  it('b never right after d (nor p after q), and the reverse', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const plan = buildCustomSession(items, {
        length: 8,
        progress: emptyProgress(),
        rng: createRng(seed),
        gameId: 'bdpq',
        apart: mirror,
      });
      expect(plan).toHaveLength(8);
      for (let i = 1; i < plan.length; i++)
        expect(mirror(plan[i - 1]?.itemId ?? '', plan[i]?.itemId ?? '')).toBe(false);
    }
  });
});
