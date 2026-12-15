import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

test('Il treno delle sillabe plays a whole session in airplane mode', async ({ page, context }) => {
  await startOffline(page, context, 'm-p-l');
  await playSession(page, /Il treno delle sillabe/, async (correctId, wrongFirst) => {
    const stage = page.locator('.game-stage');
    const build = (await stage.locator('.carriage-option').count()) > 0;
    // Build: tap a carriage. Read: each sound has 🔊 and a pick button.
    const pick = (sel: string) =>
      build
        ? stage.locator(`.carriage-option${sel} .p-option`)
        : stage.locator(`.sound-choice${sel} .sound-pick`);
    if (build) await expect(stage.locator('.engine')).toBeVisible();
    else {
      await expect(stage.locator('.syllable-card')).toBeVisible();
      await stage.locator('.sound-play').first().click();
    }
    if (wrongFirst) {
      await pick(`:not([data-choice="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toContainText('Quasi!');
      await expectNoRed(page);
    }
    await pick(`[data-choice="${correctId}"]`).click();
    if (build) await expect(stage.locator('.carriage.hooked')).toBeVisible();
  });
});
