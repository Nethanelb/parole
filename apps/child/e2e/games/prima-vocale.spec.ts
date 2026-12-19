import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('La prima vocale plays a whole session in airplane mode, at the vowels', async ({
  page,
  context,
}) => {
  // S22g: a listening game, so it is there at the vowels (any picture word, she taps the vowel).
  await startOffline(page, context, 'vowels');
  await playSession(page, /La prima vocale/, async (correctId, wrongFirst) => {
    const right = page.locator(`.game-stage .p-option[aria-label="${correctId}"]`);
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toBeVisible();
      await expectNoRed(page);
    }
    await right.click();
  });
});
