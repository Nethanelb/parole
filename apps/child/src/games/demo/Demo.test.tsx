import { loadLanguage } from '@parole/content';
import { computeProgress } from '@parole/core';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAMES } from '../registry';
import { GameDemo } from './Demo';
import { demoItem, demoItemId } from './item';
import { playRef } from './play';

afterEach(cleanup);
const pack = loadLanguage('it');
const progress = computeProgress([]);

describe('every game shows how to play (S22f)', () => {
  it('every game has a demo: its own HowTo or the taps of a hand', () => {
    for (const g of GAMES) expect(!!g.HowTo || !!g.demoTaps, g.id).toBe(true);
  });

  it.each(GAMES.filter((g) => !g.HowTo).map((g) => [g.id, g] as const))(
    '%s: the hand plays a round right, with sound, then ▶️ starts the game',
    async (_id, game) => {
      const item = demoItem(game, pack, progress, []);
      expect(item).toBeDefined();
      const played: string[] = [];
      const onDone = vi.fn();
      const { container } = render(
        <GameDemo
          game={game}
          pack={pack}
          item={item}
          stepMs={1}
          playClip={async (id) => {
            played.push(id);
            return 'played';
          }}
          onDone={onDone}
        />,
      );
      // The hand reaches the answer: the star shows, then the glowing ▶️.
      const go = await waitFor(
        () => {
          const el = container.querySelector<HTMLElement>('[data-howto-go]');
          expect(el).not.toBeNull();
          return el as HTMLElement;
        },
        { timeout: 4000 },
      );
      expect(container.querySelector('.reveal-star')).not.toBeNull();
      expect(played.length).toBeGreaterThan(0);
      expect(onDone).not.toHaveBeenCalled();
      fireEvent.click(go);
      expect(onDone).toHaveBeenCalledOnce();
    },
  );

  it('the demo never plays an item of her session', () => {
    const game = GAMES.find((g) => g.id === 'quale-parola');
    if (!game) throw new Error('no quale-parola');
    const first = demoItemId(game, pack, progress, []);
    expect(first).toBeDefined();
    const other = demoItemId(game, pack, progress, [{ itemId: first ?? '', role: 'current' }]);
    expect(other).toBeDefined();
    expect(other).not.toBe(first);
  });
});

describe('playRef (S22f)', () => {
  it('a follow sequence says which clip is playing, then nothing', async () => {
    const saying: (number | undefined)[] = [];
    await playRef(
      { ids: ['a', 'b'], gapMs: 0, follow: true },
      {
        playClip: async () => 'played',
        playSequence: async () => [],
        onSaying: (i) => saying.push(i),
      },
    );
    expect(saying).toEqual([0, 1, undefined]);
  });

  it('stops between clips once something else plays', async () => {
    const played: string[] = [];
    let cancelled = false;
    const r = await playRef(
      { ids: ['a', 'b'], gapMs: 0, follow: true },
      {
        playClip: async (id) => {
          played.push(id);
          cancelled = true;
          return 'played';
        },
        playSequence: async () => [],
        cancelled: () => cancelled,
      },
    );
    expect(played).toEqual(['a']);
    expect(r).toBe('stopped');
  });
});
