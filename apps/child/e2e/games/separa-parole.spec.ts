import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

/** Where the spaces of `sentence` go, counted in letters (gap i is before letter i). */
const gapsOf = (sentence: string): number[] => {
  const words = sentence.split(' ');
  const out: number[] = [];
  let at = 0;
  for (const w of words.slice(0, -1)) {
    at += Array.from(w).length;
    out.push(at);
  }
  return out;
};

test('Separa le parole plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 'c-g-hard');
  await playSession(page, /Separa le parole/, async (correctId, wrongFirst) => {
    const stage = page.locator('.game-stage');
    await expect(stage.locator('.joined')).toBeVisible();
    const gaps = gapsOf(correctId);
    if (wrongFirst) {
      // "Fatto" with no spaces: a gentle hint points at the first gap.
      await stage.getByRole('button', { name: 'Fatto' }).click();
      await expect(page.locator('.hint')).toContainText('Quasi!');
      await expect(stage.locator(`.gap-hint[data-gap="${gaps[0]}"]`)).toBeVisible();
      await expectNoRed(page);
    }
    for (const g of gaps) await stage.locator(`.gap[data-gap="${g}"]`).click();
    await stage.getByRole('button', { name: 'Fatto' }).click();
  });
});
