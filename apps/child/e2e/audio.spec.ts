import { expect, test } from '@playwright/test';
import { passDemo, setSetting, setStage, waitForOfflineReady } from './helpers';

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
  await passDemo(page);
  const meet = page.getByRole('button', { name: /Ho capito/ });
  const listen = page.getByRole('button', { name: 'Ascolta', exact: true });
  await expect(meet.or(listen)).toBeVisible();
  if (await meet.isVisible()) await meet.click();
  await listen.click();
  await expect(listen).toHaveAttribute('data-audio', 'played');
  expect(missing).toEqual([]);
  expect(failed).toEqual([]);
});

test('a phone marked "downloaded" before clip URLs had a hash downloads again (2026-12-16)', async ({
  page,
  context,
}) => {
  // Her phone: the manifest version was marked done (no URL fingerprint), its cache held only
  // path-only clips, and #29 changed the URLs without a version bump: no sound offline.
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
  await waitForOfflineReady(page);
  const version = await page.evaluate(async () => {
    const res = await fetch('audio/manifest.json');
    return ((await res.json()) as { version: number }).version;
  });
  await page.evaluate(() => caches.delete('parole-audio-v1'));
  await setSetting(page, 'audioPreloaded', { version, ts: 0 });

  await page.reload();
  await waitForOfflineReady(page);
  await setStage(page, 's-t-n');
  await context.setOffline(true);
  await page.reload();

  await page.getByRole('button', { name: /Quale figura\?/ }).click();
  await passDemo(page);
  const meet = page.getByRole('button', { name: /Ho capito/ });
  const listen = page.getByRole('button', { name: 'Ascolta', exact: true });
  await expect(meet.or(listen)).toBeVisible();
  if (await meet.isVisible()) await meet.click();
  await listen.click();
  await expect(listen).toHaveAttribute('data-audio', 'played');
});

test('an app resumed from memory downloads what is missing before going offline (S19b)', async ({
  page,
  context,
}) => {
  // Android keeps the installed app in memory: no reload, so start-up code doesn't run again.
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
  await waitForOfflineReady(page);
  await setStage(page, 's-t-n');
  await page.reload();
  await expect(page.getByRole('button', { name: /Quale figura\?/ })).toBeVisible();
  await waitForOfflineReady(page);
  // The clips are gone (evicted, or never fetched by old code), but the "done" marker stays.
  await page.evaluate(() => caches.delete('parole-audio-v1'));
  // She brings the app back on screen: no reload.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await waitForOfflineReady(page);
  await context.setOffline(true);

  await page.getByRole('button', { name: /Quale figura\?/ }).click();
  await passDemo(page);
  const meet = page.getByRole('button', { name: /Ho capito/ });
  const listen = page.getByRole('button', { name: 'Ascolta', exact: true });
  await expect(meet.or(listen)).toBeVisible();
  if (await meet.isVisible()) await meet.click();
  await listen.click();
  await expect(listen).toHaveAttribute('data-audio', 'played');
  await expect(page.locator('.word-fallback')).toHaveCount(0);
});
