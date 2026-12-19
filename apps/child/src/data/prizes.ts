/** Her star jar and the stickers she picked from it (S22e; rules in core's `rewards.ts`). */
import { fullJars, jarFill, prizeOwed, startMark } from '@parole/core';
import { type SettingsRepo, settingsRepo } from './settings';

export interface Prizes {
  /** Stars in the jar she is filling. */
  fill: number;
  /** A full jar waits for her to pick a sticker. */
  owed: boolean;
  /** Stickers she picked, oldest first. */
  owned: string[];
}

/** Her jar for `stars`; sets the first mark (one welcome pick) the first time it is asked. */
export async function getPrizes(
  stars: number,
  settings: SettingsRepo = settingsRepo,
): Promise<Prizes> {
  let mark = await settings.get('jarMark');
  if (mark === undefined) {
    mark = startMark(stars);
    await settings.set('jarMark', mark);
  }
  const owned = await settings.get('prizes');
  return { fill: jarFill(stars), owed: prizeOwed(stars, mark), owned };
}

/** She picked `sticker` from a full jar: keep it and count her jars up to now. */
export async function pickPrize(
  sticker: string,
  stars: number,
  settings: SettingsRepo = settingsRepo,
): Promise<void> {
  const owned = await settings.get('prizes');
  await settings.set('prizes', [...owned, sticker]);
  await settings.set('jarMark', fullJars(stars));
}

/** S22g: a sticker for finishing her Verifica (effort, never the score): no jar counted. */
export async function addPrize(sticker: string, settings: SettingsRepo = settingsRepo) {
  const owned = await settings.get('prizes');
  await settings.set('prizes', [...owned, sticker]);
}
