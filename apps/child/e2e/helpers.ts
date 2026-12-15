import type { Page } from '@playwright/test';

/** Waits until the service worker controls the page and the first-run clip download is done. */
export async function waitForOfflineReady(page: Page): Promise<void> {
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
}

/** Runs `fn` on one object store of the app's IndexedDB database. */
async function withStore<T>(
  page: Page,
  store: string,
  mode: 'readonly' | 'readwrite',
  op: 'count' | { put: unknown },
): Promise<T> {
  return page.evaluate(
    ({ store, mode, op }) =>
      new Promise<T>((resolve, reject) => {
        const open = indexedDB.open('parole');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const s = db.transaction(store, mode).objectStore(store);
          const req = op === 'count' ? s.count() : s.put(op.put);
          req.onsuccess = () => {
            db.close();
            resolve(req.result as T);
          };
          req.onerror = () => reject(req.error);
        };
      }),
    { store, mode, op },
  );
}

/**
 * Sets her curriculum stage, as the parents will in S16. The default first stage (vowels) has
 * no readable words, so word games are hidden there.
 */
export async function setStage(page: Page, stageId: string): Promise<void> {
  await withStore(page, 'settings', 'readwrite', {
    put: { key: 'position', value: { stageId, setBy: 'parent', ts: 0 } },
  });
}

export async function countAttempts(page: Page): Promise<number> {
  return withStore<number>(page, 'attempts', 'readonly', 'count');
}
