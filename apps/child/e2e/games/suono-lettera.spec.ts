import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Il suono della lettera plays from the first stage in airplane mode', async ({
  page,
  context,
}) => {
  // The first-run stage (vowels): this is the game she can play before she reads any word.
  await startOffline(page, context, 'vowels');
  await expect(page.getByRole('button', { name: /Il suono della lettera/ })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/vocale giusta/i);
  await playSession(page, /Il suono della lettera/, async (correctId, wrongFirst) => {
    await expect(page.locator('.game-stage .p-option')).toHaveCount(3);
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toContainText('Quasi!');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  });
});
