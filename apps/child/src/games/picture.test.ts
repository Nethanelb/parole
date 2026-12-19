/** S18c, against memorising: every game moves the right answer, and check rounds can hide pictures. */
import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { GAMES } from './registry';
import { hasPicture, isWord, NO_PICTURE, PICTOGRAM_PREFIX, pictureOf } from './shared';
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
    // Not Fai rima: played by ear, its pictures are how she answers (S22f).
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
    const emoji = pictureOf(item as Word);
    // The item's picture is nowhere in the round; single-picture games show 👂 instead.
    expect(text.includes(emoji)).toBe(false);
    if ('emoji' in hidden) expect(hidden.emoji).toBe(NO_PICTURE);
  });
});

describe('a game never gets a word it can’t show (S22b)', () => {
  /** Games where she hears the word and spells or builds it: they take words with no picture. */
  const LISTENING = new Set(['dettato', 'costruisci-parola']);
  const wordGames = real.filter((g) => g.itemsFrom !== 'custom');
  const noPicture = pack.words.filter((w) => !hasPicture(w));

  it('the pack has words with no picture', () => {
    expect(noPicture.length).toBeGreaterThan(100);
  });

  it.each(wordGames.filter((g) => !LISTENING.has(g.id)).map((g) => [g.id, g] as const))(
    '%s (a picture game) only gets words with a picture',
    (_id, game) => {
      const words = game.eligible(pack.words, pack).filter(isWord);
      expect(words.length).toBeGreaterThan(0);
      expect(words.filter((w) => !hasPicture(w)).map((w) => w.id)).toEqual([]);
    },
  );

  it.each([...LISTENING].map((id) => [id, real.find((g) => g.id === id) as AnyGame] as const))(
    '%s takes words with no picture and shows 👂 for them',
    (_id, game) => {
      const words = game.eligible(pack.words, pack).filter(isWord);
      const bare = words.filter((w) => !hasPicture(w));
      expect(bare.length).toBeGreaterThan(100);
      for (const w of bare.slice(0, 20)) {
        const round = game.buildRound(w, { pack, rng: createRng(1) }) as Round & {
          emoji: string;
        };
        expect(round.emoji).toBe(NO_PICTURE);
        expect(round.picture).toBe(false);
      }
    },
  );
});

describe('pictograms play like emoji (S22c)', () => {
  // Every picture-less word gets a made-up pictogram id; emoji words keep their emoji.
  let next = 900_000;
  const withPictograms = {
    ...pack,
    words: pack.words.map((w) => (hasPicture(w) ? w : { ...w, pictogram: next++ })),
  };
  const pictured = (w: { emoji: string; pictogram?: number }) =>
    w.emoji === '' && w.pictogram !== undefined;
  const pictureGames = real.filter((g) => g.itemsFrom !== 'custom');

  it('a word with a pictogram shows it, never with its emoji', () => {
    const w = withPictograms.words.find(pictured);
    expect(w && pictureOf(w)).toMatch(new RegExp(`^${PICTOGRAM_PREFIX}\\d+$`));
    const e = withPictograms.words.find((x) => x.emoji !== '');
    expect(e && pictureOf(e)).toBe(e?.emoji);
  });

  it.each(pictureGames.map((g) => [g.id, g] as const))(
    '%s plays pictogram words and shows their pictogram',
    (_id, game) => {
      const words = game.eligible(withPictograms.words, withPictograms).filter(isWord);
      const pic = words.filter(pictured);
      // Games limited to hand-made relations (rhymes, doubles, minimal pairs) may have none.
      for (const w of pic.slice(0, 10)) {
        const round = game.buildRound(w, { pack: withPictograms, rng: createRng(1) });
        expect(JSON.stringify(round)).toContain(pictureOf(w));
        const hidden = game.buildRound(w, {
          pack: withPictograms,
          rng: createRng(1),
          noPicture: true,
          level: 2,
        });
        // Fai rima keeps its pictures: played by ear, they are how she answers (S22f).
        if (game.id !== 'fai-rima') expect(JSON.stringify(hidden)).not.toContain(pictureOf(w));
      }
    },
  );

  it('related forms share a pictogram, yet no round shows two equal pictures', () => {
    // The parents gave nero/nera/neri/nere one picture; the real pack carries their picks.
    const ids = pack.words.flatMap((w) => (w.pictogram === undefined ? [] : [w.pictogram]));
    expect(new Set(ids).size).toBeLessThan(ids.length);
    const shared = new Set(ids.filter((id, i) => ids.indexOf(id) !== i));
    /** Every list of choices in a round: arrays of objects that carry a picture. */
    const choiceLists = (v: unknown): { emoji: string }[][] => {
      if (Array.isArray(v)) {
        const here = v.every((x) => typeof x === 'object' && x !== null && 'emoji' in x)
          ? [v as { emoji: string }[]]
          : [];
        return [...here, ...v.flatMap(choiceLists)];
      }
      return typeof v === 'object' && v !== null ? Object.values(v).flatMap(choiceLists) : [];
    };
    for (const game of pictureGames) {
      const risky = game
        .eligible(pack.words, pack)
        .filter(isWord)
        .filter((w) => w.pictogram !== undefined && shared.has(w.pictogram));
      for (const w of risky) {
        for (const level of [1, 3] as const) {
          for (const seed of [1, 2]) {
            const round = game.buildRound(w, { pack, rng: createRng(seed), level });
            for (const list of choiceLists(round)) {
              const shown = list.map((c) => c.emoji).filter((e) => e !== '');
              expect(new Set(shown).size, `${game.id} ${w.text}`).toBe(shown.length);
            }
          }
        }
      }
    }
  }, 60_000);

  it('picture games get more words with pictograms', () => {
    const quale = real.find((g) => g.id === 'quale-parola') as AnyGame;
    const before = quale.eligible(pack.words, pack).length;
    const after = quale.eligible(withPictograms.words, withPictograms).length;
    expect(after).toBeGreaterThan(before);
  });
});
