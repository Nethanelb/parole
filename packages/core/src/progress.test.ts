import { describe, expect, it } from 'vitest';
import {
  applyAttempt,
  computeProgress,
  emptyProgress,
  isoWeek,
  MASTERY_WINDOW,
  MAX_COUNTED_MS,
  type Progress,
  timeCounts,
} from './progress';
import { createRng, shuffle } from './rng';
import { attempt } from './testing';
import type { Attempt } from './types';

function fold(attempts: Attempt[]): Progress {
  return attempts.reduce((p, a) => applyAttempt(p, a), emptyProgress());
}

/** A mixed log: meets, previews, current and review items over two weeks. */
function sampleLog(): Attempt[] {
  const day = 86_400_000;
  const start = Date.UTC(2026, 11, 7, 9);
  const words = ['mano', 'nave', 'sole', 'luna', 'gatto'];
  const roles = ['current', 'review', 'preview', 'meet', 'surewin'] as const;
  const skills = ['minimal-pairs', 'letter-confusion', 'dictation'] as const;
  const r = createRng(5);
  return Array.from({ length: 60 }, (_, i) =>
    attempt({
      ts: start + Math.floor(i / 6) * day + i * 1000,
      itemId: words[i % words.length],
      role: roles[i % roles.length],
      skill: skills[i % skills.length],
      correctFirstTry: r.next() > 0.35,
      pair: i % 4 === 0 ? 'M/N' : undefined,
    }),
  );
}

describe('computeProgress', () => {
  it('is empty for an empty log', () => {
    expect(computeProgress([])).toEqual(emptyProgress());
  });

  it('is deterministic whatever order the rows arrive in', () => {
    const log = sampleLog();
    const a = computeProgress(log);
    expect(computeProgress(shuffle(createRng(1), log))).toEqual(a);
    expect(computeProgress(log.slice().reverse())).toEqual(a);
  });

  it('counts a duplicated attempt (re-synced) once', () => {
    const a = attempt({ correctFirstTry: false });
    expect(computeProgress([a, { ...a }])).toEqual(computeProgress([a]));
  });

  it('counts words: seen, ok, ko, meets, appearances, timestamps', () => {
    const log = [
      attempt({ itemId: 'nave', role: 'meet', gameId: 'meet', skill: 'meet' }),
      attempt({ itemId: 'nave', correctFirstTry: true }),
      attempt({ itemId: 'nave', correctFirstTry: false, wrongChoice: 'mave' }),
    ];
    const w = computeProgress(log).words.nave;
    expect(w).toMatchObject({ seen: 3, ok: 1, ko: 1, meets: 1, appearances: 2 });
    expect(w?.firstSeenTs).toBe(log[0]?.ts);
    expect(w?.lastTs).toBe(log[2]?.ts);
  });

  it('meets are not scored: no skill entry, no ok/ko', () => {
    const p = computeProgress([attempt({ role: 'meet', gameId: 'meet', skill: 'meet' })]);
    expect(p.skills.meet).toBeUndefined();
    expect(p.words.mano).toMatchObject({ ok: 0, ko: 0, meets: 1 });
  });

  it('mastery is first-try accuracy over the last 20 scored attempts', () => {
    const misses = Array.from({ length: 10 }, () => attempt({ correctFirstTry: false }));
    const hits = Array.from({ length: 20 }, () => attempt({ correctFirstTry: true }));
    expect(computeProgress(misses).skills['minimal-pairs']?.mastery).toBe(0);
    const p = computeProgress([...misses, ...hits]);
    const s = p.skills['minimal-pairs'];
    expect(s).toMatchObject({ ok: 20, ko: 10, mastery: 1 });
    expect(s?.recent).toHaveLength(MASTERY_WINDOW);
    const mixed = computeProgress([...hits.slice(0, 3), ...misses.slice(0, 1)]);
    expect(mixed.skills['minimal-pairs']?.mastery).toBe(0.75);
  });

  it('keeps mastery per skill', () => {
    const p = computeProgress([
      attempt({ skill: 'dictation', correctFirstTry: false }),
      attempt({ skill: 'rhyme', correctFirstTry: true }),
    ]);
    expect(p.skills.dictation?.mastery).toBe(0);
    expect(p.skills.rhyme?.mastery).toBe(1);
  });

  it('counts letter-pair confusions', () => {
    const p = computeProgress([
      attempt({ pair: 'M/N', correctFirstTry: false }),
      attempt({ pair: 'M/N', correctFirstTry: true }),
      attempt({ pair: 'B/D', correctFirstTry: false }),
      attempt({}),
    ]);
    expect(p.pairs).toEqual({ 'M/N': { ok: 1, ko: 1 }, 'B/D': { ok: 0, ko: 1 } });
  });

  describe('stars (S22e: effort, not accuracy)', () => {
    it('gives one per finished round, right or wrong on the first try', () => {
      const p = computeProgress([attempt({}), attempt({ correctFirstTry: false, tries: 3 })]);
      expect(p.stars).toBe(2);
    });
    it('gives one per meet', () => {
      const p = computeProgress([
        attempt({ itemId: 'luna', role: 'meet', gameId: 'meet', skill: 'meet' }),
        attempt({ itemId: 'sole', role: 'meet', gameId: 'meet', skill: 'meet' }),
      ]);
      expect(p.stars).toBe(2);
    });
    it('gives no extra star for a first preview', () => {
      const p = computeProgress([
        attempt({ itemId: 'luna', role: 'preview', correctFirstTry: false }),
        attempt({ itemId: 'sole', role: 'preview', correctFirstTry: true }),
      ]);
      expect(p.stars).toBe(2);
    });
    it('gives none for a round she left, but the miss still counts', () => {
      const p = computeProgress([
        attempt({ itemId: 'luna', correctFirstTry: false, tries: 1, left: true }),
      ]);
      expect(p.stars).toBe(0);
      expect(p.words.luna?.ko).toBe(1);
    });
  });

  describe('answer times (S22e)', () => {
    it('leave answers over a minute out of the time records', () => {
      const p = computeProgress([
        attempt({ itemId: 'luna', responseMs: 2000 }),
        attempt({ itemId: 'luna', responseMs: MAX_COUNTED_MS + 1 }),
      ]);
      expect(p.words.luna?.recentMs).toEqual([2000]);
      expect(p.skills['minimal-pairs']?.recentMs).toEqual([2000]);
      expect(p.words.luna?.ok).toBe(2);
    });
    it('count an answer of exactly a minute', () => {
      expect(timeCounts({ responseMs: MAX_COUNTED_MS })).toBe(true);
      expect(timeCounts({ responseMs: MAX_COUNTED_MS + 1 })).toBe(false);
    });
  });

  describe('preview grace', () => {
    it('misses in the first 3 preview appearances do not lower mastery', () => {
      const hit = attempt({ itemId: 'mano', correctFirstTry: true });
      const previewMisses = Array.from({ length: 3 }, () =>
        attempt({ itemId: 'gnomo', role: 'preview', correctFirstTry: false }),
      );
      const p = computeProgress([hit, ...previewMisses]);
      expect(p.skills['minimal-pairs']?.mastery).toBe(1);
      expect(p.skills['minimal-pairs']?.ko).toBe(3);
      expect(p.words.gnomo).toMatchObject({ ko: 3, previewAppearances: 3 });
    });

    it('a 4th preview miss does lower mastery', () => {
      const log = [
        attempt({ correctFirstTry: true }),
        ...Array.from({ length: 4 }, () =>
          attempt({ itemId: 'gnomo', role: 'preview', correctFirstTry: false }),
        ),
      ];
      expect(computeProgress(log).skills['minimal-pairs']?.mastery).toBe(0.5);
    });

    it('preview successes during grace still raise mastery', () => {
      const p = computeProgress([
        attempt({ correctFirstTry: false }),
        attempt({ itemId: 'gnomo', role: 'preview', correctFirstTry: true }),
      ]);
      expect(p.skills['minimal-pairs']?.mastery).toBe(0.5);
    });

    it('grace is per word and only for the preview role', () => {
      const p = computeProgress([
        attempt({ itemId: 'gnomo', role: 'preview', correctFirstTry: false }),
        attempt({ itemId: 'gnomo', role: 'review', correctFirstTry: false }),
      ]);
      const s = p.skills['minimal-pairs'];
      expect(s?.recent).toEqual([false]);
      expect(s?.mastery).toBe(0);
    });
  });

  describe('recent errors', () => {
    it('an error stops being recent after 3 later correct answers', () => {
      const miss = attempt({ correctFirstTry: false });
      const hits = Array.from({ length: 3 }, () => attempt({ correctFirstTry: true }));
      expect(computeProgress([miss, ...hits.slice(0, 2)]).words.mano?.koRecent).toBe(1);
      const w = computeProgress([miss, ...hits]).words.mano;
      expect(w).toMatchObject({ ko: 1, koRecent: 0 });
    });

    it('a newer error stays recent while an older one ages', () => {
      const log = [
        attempt({ correctFirstTry: false }),
        attempt({ correctFirstTry: true }),
        attempt({ correctFirstTry: true }),
        attempt({ correctFirstTry: false }),
        attempt({ correctFirstTry: true }),
      ];
      expect(computeProgress(log).words.mano).toMatchObject({ ko: 2, koRecent: 1 });
    });
  });

  describe('newWordsMet', () => {
    it('counts words first met (meet or preview) by ISO week', () => {
      const mon = Date.UTC(2026, 11, 14, 9); // 2026-W51
      const nextMon = Date.UTC(2026, 11, 21, 9); // 2026-W52
      const p = computeProgress([
        attempt({ ts: mon, itemId: 'gnomo', role: 'meet', gameId: 'meet', skill: 'meet' }),
        attempt({ ts: mon + 1, itemId: 'gnomo', role: 'preview' }),
        attempt({ ts: mon + 2, itemId: 'scuola', role: 'preview' }),
        attempt({ ts: mon + 3, itemId: 'mano', role: 'current' }),
        attempt({ ts: nextMon, itemId: 'chiave', role: 'meet', gameId: 'meet', skill: 'meet' }),
      ]);
      expect(p.newWordsMet).toEqual({ '2026-W51': 2, '2026-W52': 1 });
    });
  });
});

describe('applyAttempt', () => {
  it('gives the same result as folding the whole log', () => {
    const log = sampleLog();
    expect(fold(log)).toEqual(computeProgress(log));
  });

  it('matches computeProgress at every step', () => {
    const log = sampleLog().slice(0, 25);
    let p = emptyProgress();
    log.forEach((a, i) => {
      p = applyAttempt(p, a);
      expect(p).toEqual(computeProgress(log.slice(0, i + 1)));
    });
  });

  it('does not change its input', () => {
    const log = sampleLog();
    const before = fold(log.slice(0, 30));
    const snapshot = JSON.parse(JSON.stringify(before)) as Progress;
    for (const a of log.slice(30)) applyAttempt(before, a);
    expect(before).toEqual(snapshot);
  });

  it('ignores an attempt it has already seen', () => {
    const a = attempt({});
    const p = applyAttempt(emptyProgress(), a);
    expect(applyAttempt(p, a)).toBe(p);
  });
});

describe('isoWeek', () => {
  it('handles year boundaries', () => {
    expect(isoWeek(Date.UTC(2026, 11, 14))).toBe('2026-W51');
    expect(isoWeek(Date.UTC(2021, 0, 3))).toBe('2020-W53'); // Sunday
    expect(isoWeek(Date.UTC(2021, 0, 4))).toBe('2021-W01'); // Monday
    expect(isoWeek(Date.UTC(2024, 11, 30))).toBe('2025-W01');
  });
});
