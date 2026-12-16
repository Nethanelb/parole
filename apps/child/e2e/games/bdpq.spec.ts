import { expect, test } from '@playwright/test';
import { countAttempts, expectNoRed, playSession, startOffline } from '../helpers';

test('b d p q plays 8 first-letter rounds in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 'r-d-f-v-b');
  const rounds = await playSession(page, /b d p q/, async (correctId, wrongFirst) => {
    await expect(page.locator('.game-stage .p-option')).toHaveCount(4);
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      // A picture to listen to, never a sentence to read (S19b).
      await expect(page.locator('.hint .hint-ear')).toBeVisible();
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    // The word is revealed, and it starts with the letter.
    await expect(page.locator('.reveal-word')).toHaveText(new RegExp(`^${correctId}`, 'i'));
  });
  expect(rounds).toBe(8);
  expect(await countAttempts(page)).toBe(8);
});
