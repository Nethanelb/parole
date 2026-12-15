import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Leggi e trova plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 'c-g-hard');
  await playSession(page, /Leggi e trova/, async (correctId, wrongFirst) => {
    await expect(page.locator('.game-stage .sentence')).toBeVisible();
    await expect(page.locator('.game-stage .p-option')).toHaveCount(3);
    if (wrongFirst) {
      await page
        .locator(`.game-stage [data-choice]:not([data-choice="${correctId}"]) .p-option`)
        .first()
        .click();
      await expect(page.locator('.hint')).toContainText('una parola alla volta');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage [data-choice="${correctId}"] .p-option`).click();
  });
});
