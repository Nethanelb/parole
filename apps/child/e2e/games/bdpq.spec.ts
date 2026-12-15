import { expect, test } from '@playwright/test';
import { countAttempts, expectNoRed, playSession, startOffline } from '../helpers';

test('b d p q plays 8 letter rounds in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 'r-d-f-v-b');
  const rounds = await playSession(page, /b d p q/, async (correctId, wrongFirst) => {
    await expect(page.locator('.game-stage .p-option')).toHaveCount(4);
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toContainText(/asta|pancia/);
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    await expect(page.locator('.reveal-note')).toContainText(`${correctId}:`);
  });
  expect(rounds).toBe(8);
  expect(await countAttempts(page)).toBe(8);
});
