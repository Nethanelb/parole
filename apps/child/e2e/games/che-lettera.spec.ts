import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Che lettera? plays a whole session in airplane mode', async ({ page, context }) => {
  // Z is taught at z-q, so M/N, S/Z, F/V and B/D words can all come up.
  await startOffline(page, context, 'z-q');
  await playSession(page, /Che lettera\?/, async (correctId, wrongFirst) => {
    const right = page.locator(`.game-stage .p-option[aria-label="${correctId.toUpperCase()}"]`);
    if (wrongFirst) {
      await page
        .locator(`.game-stage .p-option:not([aria-label="${correctId.toUpperCase()}"])`)
        .click();
      await expect(page.locator('.hint')).toContainText('Quasi!');
      await expectNoRed(page);
    }
    await right.click();
  });
});
