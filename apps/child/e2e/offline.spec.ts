import { expect, test } from '@playwright/test';

test('home screen loads in airplane mode after the first visit', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();

  // Wait until the service worker has precached the shell and controls the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise<void>((resolve) =>
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
        once: true,
      }),
    );
  });

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /Respiriamo/ })).toBeVisible();
  // The self-hosted font came from the precache, not the network.
  expect(await page.evaluate(() => document.fonts.check('20px Andika'))).toBe(true);
});
