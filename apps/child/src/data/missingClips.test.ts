import { describe, expect, it } from 'vitest';
import { createMissingClipsRepo } from './missingClips';
import { dbOnce } from './testing';

describe('missingClipsRepo', () => {
  it('counts misses per clip, most missed first', async () => {
    const repo = createMissingClipsRepo(dbOnce());
    await repo.record('it/word/mano/normal', 1);
    await repo.record('it/word/nave/normal', 2);
    await repo.record('it/word/nave/normal', 3);
    expect(await repo.all()).toEqual([
      { clipId: 'it/word/nave/normal', count: 2, lastTs: 3 },
      { clipId: 'it/word/mano/normal', count: 1, lastTs: 1 },
    ]);
  });
});
