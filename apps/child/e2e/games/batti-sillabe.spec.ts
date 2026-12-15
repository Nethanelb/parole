import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Batti le sillabe plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  await playSession(page, /Batti le sillabe/, async (correctId, wrongFirst) => {
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toContainText('Batti le mani piano');
      await expect(page.locator('.hint')).toContainText('·');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    // One clap per syllable.
    await expect(page.locator('.claps .clap')).toHaveCount(Number(correctId));
  });
});
