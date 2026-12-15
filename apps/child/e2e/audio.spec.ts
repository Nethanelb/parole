import { expect, test } from '@playwright/test';
import { setStage, waitForOfflineReady } from './helpers';

test('a clip plays in airplane mode after the first load', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
  await waitForOfflineReady(page);
  await setStage(page, 's-t-n');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();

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

  // The session's "Ascolta" button exposes the last play result as data-audio.
  await page.getByRole('button', { name: /Quale figura\?/ }).click();
  const meet = page.getByRole('button', { name: /Ho capito/ });
  const listen = page.getByRole('button', { name: 'Ascolta', exact: true });
  await expect(meet.or(listen)).toBeVisible();
  if (await meet.isVisible()) await meet.click();
  await listen.click();
  await expect(listen).toHaveAttribute('data-audio', 'played');
  expect(missing).toEqual([]);
  expect(failed).toEqual([]);
});
