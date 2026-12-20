import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Batti le sillabe plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  await playSession(page, /Batti le sillabe/, async (correctId, wrongFirst) => {
    // Nothing written during the round: the syllables would give the count away.
    await expect(page.locator('.claps .clap-syllable')).toHaveCount(0);
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toContainText('Batti le mani piano');
      await expect(page.locator('.hint')).toContainText('·');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    // One clap per syllable, each under its written syllable (S24).
    await expect(page.locator('.claps .clap')).toHaveCount(Number(correctId));
    await expect(page.locator('.claps .clap-syllable')).toHaveCount(Number(correctId));
  });
});
