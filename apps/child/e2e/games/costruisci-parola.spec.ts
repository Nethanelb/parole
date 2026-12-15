import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Costruisci la parola plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  const tiles = page.locator('.game-stage .p-tile');
  await playSession(page, /Costruisci la parola/, async (correctId, wrongFirst) => {
    if (wrongFirst) {
      // Tiles are never dealt in order, so tapping them left to right is wrong.
      const count = await tiles.count();
      for (let i = 0; i < count; i++) await tiles.nth(i).click();
      await expect(page.locator('.hint')).toContainText('Quasi!');
      await expectNoRed(page);
      // The slots empty after a moment, then she tries again.
      await expect(tiles.first()).toBeEnabled();
    }
    for (const syllable of correctId.split('-')) {
      await page.locator(`.game-stage .p-tile[aria-label="${syllable}"]:enabled`).first().click();
    }
  });
});
