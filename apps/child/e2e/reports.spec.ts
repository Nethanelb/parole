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

/** Answers the test build's inbox like the real one, and keeps what was posted. */
async function fakeInbox(page: Page): Promise<Record<string, unknown>[]> {
  const posted: Record<string, unknown>[] = [];
  await page.route('https://inbox.parole.test/functions/v1/report-submit', async (route) => {
    posted.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  return posted;
}

test('a problem report is saved offline and sent sealed once online', async ({ page, context }) => {
  const posted = await fakeInbox(page);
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
  await expect(card.getByText(/Saved\. It goes to your inbox/)).toBeVisible();
  await expect(card.getByText('Reports on this phone (1)')).toBeVisible();
  await expect(card.getByText(/You are offline/)).toBeVisible();
  await expect(card.getByText(/waiting to send/)).toBeVisible();
  await expect(card.getByRole('button', { name: 'Send now' })).toBeDisabled();

  const [saved] = await readStore<{ text: string }>(page, 'reports');
  expect(saved?.text).toContain('The word sounded wrong');
  expect(saved?.text).toContain('- Shown: ');
  expect(saved?.text).toContain('quale-parola');

  // Back online: it goes to the inbox by itself, sealed.
  await context.setOffline(false);
  await expect.poll(() => posted.length).toBe(1);
  const [sent] = posted;
  expect(sent).toMatchObject({ kind: 'problem' });
  expect(String(sent?.sealed)).toMatch(/^PAROLE1\.[A-Za-z0-9_-]+$/);
  expect(JSON.stringify(sent)).not.toContain('sounded wrong');
  expect(JSON.stringify(sent)).not.toContain('quale-parola');
  await expect
    .poll(async () => (await readStore<{ uploadedTs?: number }>(page, 'reports'))[0]?.uploadedTs)
    .toBeGreaterThan(0);
  const [stored] = await readStore<{ uid?: string }>(page, 'reports');
  expect(stored?.uid).toBe(sent?.uid);
});

test('a parent reports from the game screen by holding the 🐞', async ({ page, context }) => {
  const posted = await fakeInbox(page);
  await startOffline(page, context, 's-t-n');
  await context.setOffline(false);
  await page.getByRole('button', { name: /Quale parola\?/ }).click();
  await expect(page.locator('main.session')).toBeVisible();
  const bug = page.getByRole('button', { name: /Report a problem/ });
  // A tap does nothing.
  await bug.click();
  await expect(page.getByRole('dialog', { name: /What went wrong/ })).toHaveCount(0);
  await bug.hover();
  await page.mouse.down();
  await page.waitForTimeout(3300);
  await page.mouse.up();
  const form = page.getByRole('dialog', { name: /What went wrong/ });
  await expect(form).toBeVisible();
  await form.getByRole('textbox').fill('The picture is wrong');
  await form.getByRole('button', { name: 'Save and send' }).click();
  await expect(form.getByText(/Thanks: saved/)).toBeVisible();
  await expect.poll(() => posted.length).toBe(1);
  const [saved] = await readStore<{ text: string }>(page, 'reports');
  expect(saved?.text).toContain('The picture is wrong');
  expect(saved?.text).toContain('quale-parola');
  // Back to the game, still paused: she taps ▶️ to go on.
  await form.getByRole('button', { name: 'Back to the game' }).click();
  await expect(page.locator('[data-resume]')).toBeVisible();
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
