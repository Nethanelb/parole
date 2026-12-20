import { expect, test } from '@playwright/test';
import { addAttempts, expectNoRed, playSession, setSetting, startOffline } from '../helpers';

const DAY = 86_400_000;

const row = (id: string, ts: number, over: Record<string, unknown>) => ({
  id,
  deviceId: 'd',
  childId: 'c',
  ts,
  role: 'current',
  correctFirstTry: true,
  tries: 1,
  responseMs: 1500,
  packVersion: 1,
  ...over,
});

test('a P/B swap on 2 days brings a contrast round with the throat cue, in airplane mode (S23)', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await startOffline(page, context, 'r-d-f-v-b');
  const now = Date.now();
  await setSetting(page, 'schoolUnits', {
    taught: ['vowels', 'm', 'p', 'l', 's', 't', 'n', 'r', 'd', 'f', 'v', 'b'],
    newest: ['b'],
    setBy: 'parent',
    ts: now,
  });
  const swap = (d: number) =>
    row(`e2e-swap-${d}`, now - d * DAY, {
      gameId: 'che-lettera',
      skill: 'letter-confusion',
      itemId: 'pera',
      pair: 'B/P',
      correctFirstTry: false,
      wrongChoice: 'b',
      tries: 2,
    });
  // Both letters secure alone (2 right each, after the swaps): contrast rounds come.
  const secure = ['p', 'b'].flatMap((l) =>
    [0, 1].map((i) =>
      row(`e2e-${l}-${i}`, now - DAY / 2 + i * 3_600_000, {
        gameId: 'suono-lettera',
        skill: 'letter-sound',
        itemId: `sound:${l}`,
      }),
    ),
  );
  await addAttempts(page, [swap(3), swap(2), ...secure]);
  await page.reload();

  let contrasts = 0;
  await playSession(page, /Quale parola\?/, async (correctId) => {
    const contrast = page.locator('.game-quale-parola[data-contrast="B/P"]');
    if (await contrast.isVisible()) {
      contrasts += 1;
      // Both real words are written (pere / bere); no pictures.
      await expect(contrast.locator('.p-option')).toHaveCount(2);
      await expect(contrast.locator('img')).toHaveCount(0);
      await contrast.locator(`.p-option:not([aria-label="${correctId}"])`).click();
      // The hint: the hand on the throat and the two words, no sentence to read.
      await expect(page.locator('.hint')).toContainText('🖐️');
      await expect(page.locator('.hint')).toContainText('·');
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  });
  // 1 contrast round to at least 3 known ones.
  expect(contrasts).toBe(1);
});
