import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, setSetting, startOffline } from '../helpers';

test('Fai rima plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  // Fai rima opens after good sessions of Batti le sillabe (S22f): as if they were played.
  await setSetting(page, 'gamesOpened', ['fai-rima']);
  await page.reload();
  await playSession(page, /Fai rima/, async (correctId, wrongFirst) => {
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toContainText('Ascolta la fine');
      await expectNoRed(page);
    }
    // By ear (S22f): pictures only, no written word before the answer.
    const texts = await page.locator('.game-stage .p-option').allTextContents();
    expect(texts.join('')).not.toMatch(/[a-z]/i);
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    // The reveal pairs the two rhyming words, their shared ending marked.
    await expect(page.locator('.reveal-word')).toContainText(correctId);
    await expect(page.locator('.rhyme-end').first()).toBeVisible();
  });
});
