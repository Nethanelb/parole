import { expect, test } from '@playwright/test';
import { countAttempts, setStage, waitForOfflineReady } from './helpers';

test.beforeEach(async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
  await waitForOfflineReady(page);
  await setStage(page, 's-t-n');
  await context.setOffline(true);
  await page.reload();
});

test('a whole demo session plays in airplane mode and stores every attempt', async ({ page }) => {
  await page.getByRole('button', { name: /Quale figura\?/ }).click();
  const main = page.locator('main.session');
  await expect(main).toBeVisible();

  let rounds = 0;
  for (let guard = 0; guard < 30; guard++) {
    if ((await main.getAttribute('data-phase')) === 'end') break;
    const round = (await main.getAttribute('data-round')) ?? '';
    const meet = page.getByRole('button', { name: /Ho capito/ });
    if (await meet.isVisible()) {
      await meet.click();
    } else {
      // Two pictures: if the first is wrong, a gentle hint comes and the other one is right.
      const options = page.locator('.game-stage .p-option');
      await options.first().click();
      await expect(page.locator('.reveal, .hint').first()).toBeVisible();
      if (await page.locator('.hint').isVisible()) await options.nth(1).click();
    }
    rounds += 1;
    await page.waitForFunction((r) => {
      const m = document.querySelector<HTMLElement>('main.session');
      return !!m && (m.dataset.round !== r || m.dataset.phase === 'end');
    }, round);
  }

  await expect(page.getByRole('heading', { name: 'Bravissima!' })).toBeVisible();
  expect(rounds).toBeGreaterThanOrEqual(6);
  await expect(page.locator('.dot')).toHaveCount(rounds);
  // One attempt per round, meets included, all written before the end screen.
  expect(await countAttempts(page)).toBe(rounds);

  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
});

test('the calm corner opens from home and can be left', async ({ page }) => {
  await page.getByRole('button', { name: /Respiriamo insieme/ }).click();
  await expect(page.getByText('Inspira…')).toBeVisible();
  await page.getByRole('button', { name: 'Esci' }).click();
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
});
