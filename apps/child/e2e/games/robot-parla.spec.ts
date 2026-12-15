import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Il robot parla plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  await playSession(page, /Il robot parla/, async (correctId, wrongFirst) => {
    await expect(page.getByRole('img', { name: 'Il robot' })).toBeVisible();
    await expect(page.locator('.game-stage .p-option')).toHaveCount(3);
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toContainText('Il robot lo ridice piano');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  });
});
