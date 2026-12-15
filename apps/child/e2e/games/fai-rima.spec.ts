import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Fai rima plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  await playSession(page, /Fai rima/, async (correctId, wrongFirst) => {
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toContainText('Ascolta la fine');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    // The reveal pairs the two rhyming words.
    await expect(page.locator('.reveal-word')).toContainText(correctId);
  });
});
