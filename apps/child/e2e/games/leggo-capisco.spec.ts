import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Leggo e capisco plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 'm-p-l');
  const stage = page.locator('.game-stage');
  await playSession(page, /Leggo e capisco/, async (correctId, wrongFirst) => {
    // No picture: she understands from the text alone.
    await expect(stage.locator('.pic, img')).toHaveCount(0);
    if (await stage.locator('.lc-scrivi').isVisible()) {
      const tiles = stage.locator('.p-tile');
      if (wrongFirst) {
        // Tiles are never dealt in order, so tapping them left to right is wrong.
        const count = await tiles.count();
        for (let i = 0; i < count; i++) await tiles.nth(i).click();
        await expect(page.locator('.hint')).toContainText('Quasi!');
        await expectNoRed(page);
        await expect(tiles.first()).toBeEnabled();
      }
      for (const word of correctId.split(' '))
        await stage
          .locator(`.p-tile:enabled`)
          .filter({ hasText: new RegExp(`^${word}$`, 'i') })
          .first()
          .click();
      return;
    }
    // A question (or "Quale frase ha senso?") and written answers.
    await expect(stage.locator('.game-question')).toBeVisible();
    const choice = (id: string) => stage.locator(`[data-choice=${JSON.stringify(id)}] button`);
    if (wrongFirst) {
      await stage
        .locator(`[data-choice]:not([data-choice=${JSON.stringify(correctId)}]) button`)
        .first()
        .click();
      await expect(page.locator('.hint')).toContainText('Quasi!');
      await expectNoRed(page);
    }
    await choice(correctId).click();
  });
});
