import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Una o due plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 'doubles');
  await playSession(page, /Una o due/, async (correctId, wrongFirst) => {
    await expect(page.locator('.game-stage .p-option')).toHaveCount(2);
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).click();
      await expect(page.locator('.hint')).toContainText('due volte');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    await expect(page.locator('.reveal-word')).toContainText(correctId);
  });
});
