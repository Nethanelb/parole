import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Scatole dei suoni plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  const tiles = page.locator('.game-stage .scatole-tiles .p-tile:enabled');
  await playSession(page, /Scatole dei suoni/, async (correctId, wrongFirst) => {
    const letters = Array.from(correctId);
    // One box per letter, empty at the start; the word's picture is there to see.
    await expect(page.locator('.game-stage .scatole-box')).toHaveCount(letters.length);
    await expect(page.locator('.game-stage .scatole-box.full')).toHaveCount(0);
    if (wrongFirst) {
      await page
        .locator(`.game-stage .scatole-tiles .p-tile:enabled:not([aria-label="${letters[0]}"])`)
        .first()
        .click();
      await expect(page.locator('.hint')).toContainText('sillaba per sillaba');
      await expectNoRed(page);
      // The box stays empty and the wrong tile fades: she tries again.
      await expect(page.locator('.game-stage .scatole-box.full')).toHaveCount(0);
    }
    for (const [i, letter] of letters.entries()) {
      await tiles
        .and(page.locator(`[aria-label="${letter}"]`))
        .first()
        .click();
      if (i < letters.length - 1)
        await expect(page.locator('.game-stage .scatole-box.full')).toHaveCount(i + 1);
    }
  });
});
