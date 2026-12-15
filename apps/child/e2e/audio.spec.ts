import { expect, test } from '@playwright/test';

test('a clip plays in airplane mode after the first load', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Parole' })).toBeVisible();

  // Wait for the service worker to control the page, and for the first-run clip download.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise<void>((resolve) =>
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
        once: true,
      }),
    );
  });
  await page.waitForFunction(async () => {
    const cache = await caches.open('parole-audio-v1');
    return (await cache.keys()).some((r) => r.url.endsWith('/audio/clips/_silence.mp3'));
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Parole' })).toBeVisible();

  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  const missing: string[] = [];
  await page.exposeFunction('reportMissing', (id: string) => missing.push(id));
  await page.evaluate(() =>
    window.addEventListener('clip-missing', (e) =>
      (window as unknown as { reportMissing: (id: string) => void }).reportMissing(
        (e as CustomEvent<{ clipId: string }>).detail.clipId,
      ),
    ),
  );

  const listen = page.getByRole('button', { name: 'Ascolta la parola' });
  await listen.click();
  await expect(listen).toHaveAttribute('data-audio', 'played');
  expect(missing).toEqual([]);
  expect(failed).toEqual([]);
});
