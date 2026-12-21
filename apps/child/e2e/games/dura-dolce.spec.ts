import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Dura o dolce? plays a whole session in airplane mode', async ({ page, context }) => {
  // CHE CHI taught too: both kinds of rounds (🪨 / 🍬, and CHI or CI?).
  await startOffline(page, context, 'ch-gh');
  await playSession(page, /Dura o dolce/, async (correctId, wrongFirst) => {
    const read = (await page.locator('.game-stage .dd-answers').count()) > 0;
    if (read) {
      // The word is written with its start boxed; no picture before the answer.
      await expect(page.locator('.game-stage .dd-start')).toBeVisible();
      await expect(page.locator('.game-stage .dd-pic img')).toHaveCount(0);
      await expect(page.locator('.game-stage .dd-answer')).toHaveCount(2);
      if (wrongFirst) {
        await page
          .locator(`.game-stage [data-choice]:not([data-choice="${correctId}"]) button`)
          .click();
        await expect(page.locator('.hint')).toBeVisible();
        await expectNoRed(page);
      }
      await page.locator(`.game-stage [data-choice="${correctId}"] button`).click();
      return;
    }
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toBeVisible();
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  });
});
