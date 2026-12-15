import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Dettato magico plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  const tile = (letter: string) =>
    page.locator(`.game-stage .p-tile[aria-label="${letter}"]:enabled`).first();
  const undo = page.getByRole('button', { name: "Cancella l'ultima lettera" });
  await playSession(page, /Dettato magico/, async (correctId, wrongFirst) => {
    const letters = Array.from(correctId);
    if (wrongFirst) {
      // A wrong first letter, taken back with ⌫, then a wrong spelling to the end.
      const wrong = page.locator(`.game-stage .p-tile:enabled:not([aria-label="${letters[0]}"])`);
      await wrong.first().click();
      await undo.click();
      await expect(page.locator('.game-stage .p-slot--full')).toHaveCount(0);
      await wrong.first().click();
      for (let i = 1; i < letters.length; i++) {
        await page.locator('.game-stage .p-tile:enabled').first().click();
      }
      await expect(page.locator('.hint')).toContainText('Quasi!');
      await expectNoRed(page);
      // The slots empty after a moment, then she tries again.
      await expect(page.locator('.game-stage .p-slot--full')).toHaveCount(0);
    }
    for (const letter of letters) await tile(letter).click();
  });
});
