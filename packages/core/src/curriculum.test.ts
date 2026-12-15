import { describe, expect, it } from 'vitest';
import {
  currentWords,
  earlierWords,
  type PackWord,
  previewWords,
  reachedItems,
  reviewWords,
} from './curriculum';
import { computeProgress, emptyProgress } from './progress';
import { attempt, position, testPack } from './testing';

const ids = (ws: readonly { id: string }[]) => ws.map((w) => w.id);

describe('curriculum pools', () => {
  const pack = testPack();

  it('current = words at the stage plus every notebook word', () => {
    const cur = ids(currentWords(pack, position('s3')));
    expect(cur).toHaveLength(8 + 3);
    expect(cur).toContain('s3w0');
    expect(cur).toEqual(expect.arrayContaining(['nb0', 'nb1', 'nb2']));
    expect(cur).not.toContain('s2w0');
  });

  it('preview = base words from the next 2 stages', () => {
    const prev = ids(previewWords(pack, position('s3')));
    expect(prev).toHaveLength(16);
    expect(prev.every((id) => id.startsWith('s4') || id.startsWith('s5'))).toBe(true);
    expect(prev).not.toContain('nb1');
    expect(ids(previewWords(pack, position('s6')))).toEqual([]);
    expect(ids(previewWords(pack, position('s5')))).toHaveLength(8);
  });

  it('earlier = base words from earlier stages', () => {
    expect(earlierWords(pack, position('s3'))).toHaveLength(16);
    expect(earlierWords(pack, position('s1'))).toHaveLength(0);
  });

  it('review = earlier words that are hard or have errors, heaviest first', () => {
    const progress = computeProgress([
      attempt({ itemId: 's1w1', correctFirstTry: false }),
      attempt({ itemId: 's1w1', correctFirstTry: false }),
      attempt({ itemId: 's2w0', correctFirstTry: false }),
      attempt({ itemId: 's2w5' }),
      attempt({ itemId: 's3w0', correctFirstTry: false }), // current, not review
    ]);
    const rev = reviewWords(pack, position('s3'), progress, new Set(['s1w4']));
    expect(rev.map((r) => r.word.id)).toEqual(['s1w1', 's1w4', 's2w0']);
    expect(rev.map((r) => r.weight)).toEqual([5, 4, 3]);
    expect(reviewWords(pack, position('s3'), emptyProgress())).toEqual([]);
  });
});

describe('reachedItems', () => {
  const pack = testPack();
  const item = (id: string, stage: string | null): PackWord => ({ id, stage, source: 'base' });
  const items = [
    item('none', null),
    item('a', 's2'),
    item('b', 's3'),
    item('c', 's4'),
    item('x', 'nope'),
  ];

  it('keeps stage-less items and items at or before her stage', () => {
    expect(ids(reachedItems(items, pack, position('s3')))).toEqual(['none', 'a', 'b']);
    expect(ids(reachedItems(items, pack, position('s6')))).toEqual(['none', 'a', 'b', 'c']);
  });

  it('at an unknown stage only stage-less items are reached', () => {
    expect(ids(reachedItems(items, pack, position('nowhere')))).toEqual(['none']);
  });
});
