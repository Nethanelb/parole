import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Vero o falso? plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 'm-p-l');
  await playSession(page, /Vero o falso/, async (correctId, wrongFirst) => {
    await expect(page.locator('.game-stage .sentence')).toBeVisible();
    await expect(page.locator('.game-stage .vf-btn')).toHaveCount(2);
    if (wrongFirst) {
      await page
        .locator(`.game-stage [data-choice]:not([data-choice="${correctId}"]) button`)
        .click();
      await expect(page.locator('.hint')).toContainText('Guarda il disegno');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage [data-choice="${correctId}"] button`).click();
    // A false sentence: the true one appears, with the changed word boxed.
    if (correctId === 'falso') await expect(page.locator('.game-stage .vf-changed')).toBeVisible();
  });
});
