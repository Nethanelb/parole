import { expect, type Page, test } from '@playwright/test';
import { openParent, playSession, startOffline } from './helpers';

/** Rows of one store of the app's database. */
function readStore<T>(page: Page, store: string): Promise<T[]> {
  return page.evaluate(
    (store) =>
      new Promise<T[]>((resolve, reject) => {
        const open = indexedDB.open('parole');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction(store, 'readonly').objectStore(store).getAll();
          req.onsuccess = () => {
            db.close();
            resolve(req.result as T[]);
          };
          req.onerror = () => reject(req.error);
        };
      }),
    store,
  );
}

test('a problem report is saved offline and sent sealed once online', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  await playSession(page, /Quale parola\?/, async (correctId, wrongFirst) => {
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).click();
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  });

  // Everything around her answers was logged, offline.
  const kinds = new Set((await readStore<{ kind: string }>(page, 'events')).map((e) => e.kind));
  for (const k of ['app-start', 'screen', 'session-start', 'round', 'miss', 'session-end']) {
    expect(kinds, k).toContain(k);
  }

  await openParent(page);
  const card = page.locator('section[aria-labelledby="p-report"]');
  await expect(card.getByRole('heading', { name: '🐞 Report a problem' })).toBeVisible();
  const round = card.getByLabel('Which round?');
  const firstRound = (await round.locator('option').nth(1).getAttribute('value')) ?? '';
  expect(firstRound).not.toBe('');
  await round.selectOption(firstRound);
  await card.getByLabel('What went wrong?').fill('The word sounded wrong');
  await card.getByRole('button', { name: 'Save report' }).click();
  await expect(card.getByText(/Saved\. Send it below/)).toBeVisible();
  await expect(card.getByText('Reports on this phone (1)')).toBeVisible();
  await expect(card.getByText(/You are offline/)).toBeVisible();
  await expect(card.getByRole('button', { name: 'Send' })).toBeDisabled();

  const [saved] = await readStore<{ text: string }>(page, 'reports');
  expect(saved?.text).toContain('The word sounded wrong');
  expect(saved?.text).toContain('- Shown: ');
  expect(saved?.text).toContain('quale-parola');

  // Back online: Send opens a GitHub issue whose body is sealed.
  await page.evaluate(() => {
    (window as unknown as { opened: string[] }).opened = [];
    window.open = (url?: string | URL) => {
      (window as unknown as { opened: string[] }).opened.push(String(url));
      return null;
    };
  });
  await context.setOffline(false);
  await expect(card.getByRole('button', { name: 'Send' })).toBeEnabled();
  await card.getByRole('button', { name: 'Send' }).click();
  await expect(card.getByText(/sent .* ✓/)).toBeVisible();
  const opened = await page.evaluate(() => (window as unknown as { opened: string[] }).opened);
  expect(opened).toHaveLength(1);
  const url = new URL(opened[0] ?? '');
  expect(url.pathname).toBe('/Nethanelb/parole/issues/new');
  expect(url.searchParams.get('title')).toMatch(/^Parole report: problem, \d{4}-\d\d-\d\d$/);
  const body = url.searchParams.get('body') ?? '';
  expect(body).toMatch(/PAROLE1\.[A-Za-z0-9_-]+/);
  expect(body).not.toContain('sounded wrong');
  expect(body).not.toContain('quale-parola');
});

test('the week summary is made offline', async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
  await openParent(page);
  const card = page.locator('section[aria-labelledby="p-report"]');
  await card.getByRole('button', { name: /this week's summary/ }).click();
  await expect(card.getByText('Reports on this phone (1)')).toBeVisible();
  await expect(card.getByText(/Week summary/)).toBeVisible();
  const [saved] = await readStore<{ text: string; kind: string }>(page, 'reports');
  expect(saved?.kind).toBe('week');
  expect(saved?.text).toContain('# Parole week summary');
});
