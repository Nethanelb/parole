/**
 * S22c: ARASAAC pictograms download with the clips on the first run, and a picture game shows
 * them in airplane mode.
 */
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { openParent, setStage, waitForOfflineReady } from './helpers';

const data = (file: string) =>
  JSON.parse(
    readFileSync(new URL(`../../../packages/content/data/it/${file}`, import.meta.url), 'utf8'),
  );

/** Hand-made words (always in test builds) with a picked pictogram. */
const pictured: { id: string; text: string; syllables: string[]; stage: string }[] = (
  data('words.json') as { id: string; text: string; syllables: string[]; stage: string }[]
).filter((w) => w.id in (data('pictograms.json') as Record<string, number>));

/** Adds words as the parents' notebook words: current practice, so sessions play them. */
async function addNotebookWords(page: Page, words: typeof pictured) {
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('parole');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('localWords', 'readwrite');
          for (const row of rows) tx.objectStore('localWords').put(row);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    words.map((w) => ({
      ...w,
      emoji: '',
      tags: ['notebook'],
      source: 'notebook',
      reviewed: true,
      wrote: '',
    })),
  );
}

test('pictograms are cached on the first run and show in a picture game offline', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
  await waitForOfflineReady(page);

  // The parents' check: every picture is on the phone.
  await openParent(page);
  await expect(page.getByText(/Pictures ready offline: (\d+) of \1 ✓/)).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText(/Pictograms: Sergio Palao, ARASAAC/)).toBeVisible();

  // Every word of the test pack in play (the last stage), then airplane mode.
  await page.goto('./');
  await setStage(page, 'sentences');
  expect(pictured.length).toBeGreaterThan(0);
  await addNotebookWords(page, pictured);
  await context.setOffline(true);
  await page.reload();

  const main = page.locator('main.session');
  const pictogram = page.locator('main.session img.pictogram');
  let seen = false;
  // Notebook words are current practice: a pictogram comes up within a session or two.
  for (let session = 0; session < 4 && !seen; session++) {
    await page.goto('./');
    await page.getByRole('button', { name: /Quale parola\?/ }).click();
    await expect(main).toBeVisible();
    for (let guard = 0; guard < 30 && !seen; guard++) {
      if ((await main.getAttribute('data-phase')) === 'end') break;
      if ((await pictogram.count()) > 0) {
        seen = true;
        break;
      }
      const round = (await main.getAttribute('data-round')) ?? '';
      const howTo = page.locator('.howto');
      const meet = page.getByRole('button', { name: /Ho capito/ });
      if (await howTo.isVisible()) {
        await page.locator('[data-howto-go]').click({ timeout: 20_000 });
        await expect(howTo).toBeHidden();
        continue;
      }
      if (await meet.isVisible()) await meet.click();
      else {
        const id = (await page.locator('.game-stage').getAttribute('data-answer')) ?? '';
        await page.locator(`.game-stage .p-option[aria-label="${id}"]`).click();
      }
      await page.waitForFunction((r) => {
        const m = document.querySelector<HTMLElement>('main.session');
        return !!m && (m.dataset.round !== r || m.dataset.phase === 'end');
      }, round);
    }
  }
  expect(seen).toBe(true);
  // Loaded from the cache, offline: a real image, on its light tile, with no text to read.
  const img = pictogram.first();
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
  await expect(img).toHaveAttribute('alt', '');
});
