/** S22e: the pause and the star jar, in airplane mode. */
import { expect, test } from '@playwright/test';
import { addAttempts, countAttempts, passDemo, startOffline } from './helpers';

test('⏸ pauses a round offline; ▶️ goes on and the answer is still saved', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 's-t-n');
  await page.getByRole('button', { name: /Quale figura\?/ }).click();
  await passDemo(page);
  const main = page.locator('main.session');
  await expect(main).toBeVisible();
  // A first session may start with a meet card: get to a real round first.
  const meet = page.getByRole('button', { name: /Ho capito/ });
  while (await meet.isVisible()) {
    const round = await main.getAttribute('data-round');
    await meet.click();
    await expect(main).not.toHaveAttribute('data-round', round ?? '');
  }

  await page.getByRole('button', { name: 'Pausa' }).click();
  const hold = page.getByRole('dialog', { name: /In pausa/ });
  await expect(hold).toBeVisible();
  await page.getByRole('button', { name: /Continua/ }).click();
  await expect(hold).toBeHidden();

  const before = await countAttempts(page);
  const correctId = (await page.locator('.game-stage').getAttribute('data-answer')) ?? '';
  await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  await expect(page.locator('.reveal')).toBeVisible();
  await expect.poll(() => countAttempts(page)).toBe(before + 1);
});

test('a full star jar offers 3 stickers offline; the one she picks goes in her album', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 's-t-n');
  // 10 finished rounds = 10 stars = one full jar.
  await addAttempts(
    page,
    Array.from({ length: 10 }, (_, i) => ({
      id: `e2e-jar-${i}`,
      deviceId: 'd',
      childId: 'c',
      ts: Date.now() - (10 - i) * 60_000,
      gameId: 'quale-parola',
      skill: 'minimal-pairs',
      itemId: 'mano',
      role: 'current',
      correctFirstTry: i % 2 === 0,
      tries: i % 2 === 0 ? 1 : 2,
      responseMs: 1500,
      packVersion: 1,
    })),
  );
  await page.reload();
  await page.getByRole('button', { name: /Scegli un adesivo/ }).click();
  const choices = page.getByRole('button', { name: /^Adesivo / });
  await expect(choices).toHaveCount(3);
  const name = (await choices.first().getAttribute('aria-label')) ?? '';
  await choices.first().click();
  await expect(page.getByRole('button', { name: /Scegli un adesivo/ })).toBeHidden();

  await page.getByRole('button', { name: /Il mio album/ }).click();
  await expect(page.getByRole('heading', { name: 'I miei premi' })).toBeVisible();
  await expect(page.getByRole('listitem', { name })).toBeVisible();
});
