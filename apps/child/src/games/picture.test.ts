/** S18c, against memorising: every game moves the right answer, and check rounds can hide pictures. */
import { loadLanguage } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { GAMES } from './registry';
import { NO_PICTURE } from './shared';
import type { AnyGame, Round } from './types';

const pack = loadLanguage('it');
const real = GAMES.filter((g) => g.id !== 'demo');

/** The item a game plays (custom items through `findItem`). */
function firstItem(game: AnyGame): unknown {
  const [w] = game.eligible(pack.words, pack);
  if (!w) return undefined;
  return game.findItem ? game.findItem(w.id, pack) : w;
}

/** Where the right answer sits among the round's choices; undefined for games without a list. */
function answerIndex(round: Round & { choices?: unknown[] }): number | undefined {
  if (!Array.isArray(round.choices)) return undefined;
  return round.choices.findIndex((c) =>
    typeof c === 'string' ? c === round.correctId : (c as { id: string }).id === round.correctId,
  );
}

describe('against memorising answers (S18c)', () => {
  it.each(real.map((g) => [g.id, g] as const))(
    '%s never keeps the right answer in the same place',
    (_id, game) => {
      const item = firstItem(game);
      expect(item).toBeDefined();
      const positions = new Set<number>();
      let withChoices = false;
      for (let seed = 1; seed <= 40; seed++) {
        const round = game.buildRound(item, { pack, rng: createRng(seed) });
        const i = answerIndex(round);
        if (i === undefined) continue;
        withChoices = true;
        expect(i).toBeGreaterThanOrEqual(0);
        positions.add(i);
      }
      // Batti le sillabe's choices are the numbers 1…n, in order: the answer is the count.
      if (withChoices && game.id !== 'batti-sillabe') expect(positions.size).toBeGreaterThan(1);
    },
  );

  const pictureGames = [
    'quale-parola',
    'che-lettera',
    'costruisci-parola',
    'fai-rima',
    'batti-sillabe',
    'dettato',
    'una-o-due',
    'robot-parla',
  ];

  it.each(pictureGames)('%s shows a picture, and hides it when asked', (id) => {
    const game = real.find((g) => g.id === id) as AnyGame;
    const item = firstItem(game);
    const shown = game.buildRound(item, { pack, rng: createRng(1) });
    expect(shown.picture).toBe(true);
    const hidden = game.buildRound(item, { pack, rng: createRng(1), noPicture: true, level: 2 });
    expect(hidden.picture).toBe(false);
    const text = JSON.stringify(hidden);
    const emoji = (item as { emoji: string }).emoji;
    // The item's picture is nowhere in the round; single-picture games show 👂 instead.
    expect(text.includes(emoji)).toBe(false);
    if ('emoji' in hidden) expect(hidden.emoji).toBe(NO_PICTURE);
  });
});
