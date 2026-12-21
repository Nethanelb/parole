import { readFileSync } from 'node:fs';
import { type BrowserContext, expect, type Page } from '@playwright/test';

/** The default curriculum (her class's order is the default one unless a spec ticks units). */
const CURRICULUM = JSON.parse(
  readFileSync(
    new URL('../../../packages/content/data/it/curriculum.json', import.meta.url),
    'utf8',
  ),
) as { id: string; order: number; units: string[] }[];

/** Every game a spec may open (S22g opens them one at a time; most specs need them all). */
export const ALL_GAMES = [
  'suono-lettera',
  'prima-vocale',
  'batti-sillabe',
  'robot-parla',
  'fai-rima',
  'quale-parola',
  'treno-sillabe',
  'costruisci-parola',
  'dettato',
  'che-lettera',
  'bdpq',
  'leggi-trova',
  'separa-parole',
  'una-o-due',
  'scatole-suoni',
  'leggo-capisco',
  'scrivi-dito',
  'dura-dolce',
];

/** The units of every default stage up to `stageId`: her own step there (S22g's `myStep`). */
export function unitsUpTo(stageId: string): string[] {
  const at = CURRICULUM.find((s) => s.id === stageId)?.order ?? 0;
  return CURRICULUM.filter((s) => s.order <= at).flatMap((s) => s.units);
}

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
  // The first-run download is done when every clip file (alt voices too) is in the audio cache.
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          type File = { file: string; sha256: string };
          type Rec = File & { variants?: File[] };
          const res = await fetch('audio/manifest.json');
          const { clips } = (await res.json()) as { clips: Record<string, Rec> };
          // The URL the player asks for: path + `?v=` hash start (src/audio/manifest.ts).
          const wanted = new Set(
            Object.values(clips)
              .flatMap((c) => [c, ...(c.variants ?? [])])
              .map((f) => `/audio/${f.file}?v=${f.sha256.slice(0, 16)}`),
          );
          const cache = await caches.open('parole-audio-v1');
          // Cached URLs from `/audio/` on (the base path differs), in a set: thousands of clips.
          const cached = new Set(
            (await cache.keys()).map((r) => {
              const u = new URL(r.url);
              const path = decodeURIComponent(u.pathname) + u.search;
              return path.slice(path.indexOf('/audio/'));
            }),
          );
          return [...wanted].filter((w) => !cached.has(w)).length;
        }),
      { timeout: 60_000, message: 'clip files still downloading' },
    )
    .toBe(0);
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
 * no readable words, so word games are hidden there. `ts` is when the parents set it: keep it
 * within 2 weeks of the browser's clock, or the class drifts ahead (S22's `driftSchool`).
 */
export async function setStage(
  page: Page,
  stageId: string,
  ts = Date.now(),
  {
    her = true,
    games = ALL_GAMES,
    rules = false,
  }: { her?: boolean; games?: readonly string[] | null; rules?: boolean } = {},
): Promise<void> {
  // S26d: home's rules (a due Verifica first, her turn's game first) hide the other games;
  // specs that open games from home switch them off, `memorising.spec.ts` tests them.
  await withStore(page, 'settings', 'readwrite', { put: { key: 'homeRules', value: rules } });
  await withStore(page, 'settings', 'readwrite', {
    put: { key: 'position', value: { stageId, setBy: 'parent', ts } },
  });
  // S22g: her own step (normally moved by a passed Verifica) and the open games (normally one
  // at a time) follow the stage too, unless a spec tests those (`her: false`, `games: null`).
  if (her)
    await withStore(page, 'settings', 'readwrite', {
      put: { key: 'myStep', value: { units: unitsUpTo(stageId), since: ts, setBy: 'parent' } },
    });
  // `null`: none stored, as on a phone that never had S22g (the app then picks the first ones).
  await withStore(page, 'settings', 'readwrite', {
    put: { key: 'openGames', value: games ?? undefined },
  });
}

/** Adds answers straight to her attempts log (the app rebuilds its progress from it). */
export async function addAttempts(page: Page, rows: readonly Record<string, unknown>[]) {
  for (const row of rows)
    await withStore(page, 'attempts', 'readwrite', { put: { synced: 0, ...row } });
}

/** Stores one app setting (e.g. `testMode`) straight in IndexedDB. */
export async function setSetting(page: Page, key: string, value: unknown): Promise<void> {
  await withStore(page, 'settings', 'readwrite', { put: { key, value } });
}

export async function countAttempts(page: Page): Promise<number> {
  return withStore<number>(page, 'attempts', 'readonly', 'count');
}

/** Opens the app, waits for offline readiness, sets the stage and goes offline. */
export async function startOffline(
  page: Page,
  context: BrowserContext,
  stageId: string,
  ts?: number,
) {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
  await waitForOfflineReady(page);
  await setStage(page, stageId, ts);
  await context.setOffline(true);
  await page.reload();
}

/**
 * Ends the demo on screen: a lesson (Dura o dolce?) is stepped through card by card with ▶️,
 * then the last ▶️ starts the session.
 */
export async function finishHowTo(page: Page): Promise<void> {
  const go = page.locator('[data-howto-go]');
  const next = page.locator('[data-lesson-next]');
  for (let i = 0; i < 40; i++) {
    await expect(go.or(next).first()).toBeVisible({ timeout: 20_000 });
    if (await go.isVisible()) {
      await go.click();
      return;
    }
    await next.click();
  }
  throw new Error('the lesson never ended');
}

/**
 * A game's first session starts with its demo (S22f): waits for the session's first screen and,
 * if it is the demo, lets the hand play and taps ▶️. Returns whether a demo was shown.
 */
export async function passDemo(page: Page): Promise<boolean> {
  const howTo = page.locator('.howto');
  const first = howTo
    .or(page.getByRole('button', { name: /Ho capito/ }))
    .or(page.locator('.game-stage'));
  await expect(first.first()).toBeVisible();
  if (!(await howTo.isVisible())) return false;
  await finishHowTo(page);
  await expect(howTo).toBeHidden();
  return true;
}

/** No ✗ and nothing red on screen (vowel letters aside): mistakes only get a gentle hint. */
export async function expectNoRed(page: Page): Promise<void> {
  const main = page.locator('main.session');
  await expect(main).not.toContainText(/[✗✘❌×]/);
  const reds = await main.evaluate((root) => {
    const isRed = (color: string) => {
      const m = color.match(/rgba?\((\d+), (\d+), (\d+)/);
      if (!m) return false;
      const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
      return r > 180 && g < 110 && b < 110;
    };
    // Vowels have their own fixed raspberry colour: that is letter colouring, not an error.
    return Array.from(root.querySelectorAll<HTMLElement>('*:not(.p-vow)'))
      .filter((el) => {
        const s = getComputedStyle(el);
        return [s.color, s.backgroundColor, s.borderTopColor].some(isRed);
      })
      .map((el) => el.className);
  });
  expect(reds).toEqual([]);
}

/**
 * Plays one game's session to the end screen. `answer(answerId, wrongFirst)` answers a round;
 * the first scored round is answered wrong first, and the test checks for a gentle hint.
 * Test builds put the right answer in the game stage's `data-answer`.
 */
export async function playSession(
  page: Page,
  title: RegExp,
  answer: (correctId: string, wrongFirst: boolean) => Promise<void>,
  /** False in the parents' test mode: the session must store no attempts. */
  saves = true,
): Promise<number> {
  const before = await countAttempts(page);
  await page.getByRole('button', { name: title }).click();
  const main = page.locator('main.session');
  await expect(main).toBeVisible();

  let rounds = 0;
  let missed = false;
  for (let guard = 0; guard < 30; guard++) {
    if ((await main.getAttribute('data-phase')) === 'end') break;
    const round = (await main.getAttribute('data-round')) ?? '';
    const meet = page.getByRole('button', { name: /Ho capito/ });
    const howTo = page.locator('.howto');
    if (await howTo.isVisible()) {
      // Her first session of a game starts with its demo (S19b, S22f): once the hand has
      // played, tap the glowing ▶️ (or Batti le sillabe's glowing answer).
      await finishHowTo(page);
      await expect(howTo).toBeHidden();
      continue;
    }
    // A lesson game's later sessions open with 📖 / ▶️: play.
    const offer = page.locator('[data-lesson-play]');
    if (await offer.isVisible()) {
      await offer.click();
      continue;
    }
    if (await meet.isVisible()) {
      await meet.click();
    } else {
      const correctId = (await page.locator('.game-stage').getAttribute('data-answer')) ?? '';
      expect(correctId).not.toBe('');
      await answer(correctId, !missed);
      missed = true;
      await expect(page.locator('.reveal')).toBeVisible();
    }
    rounds += 1;
    await page.waitForFunction((r) => {
      const m = document.querySelector<HTMLElement>('main.session');
      return !!m && (m.dataset.round !== r || m.dataset.phase === 'end');
    }, round);
  }

  await expect(page.getByRole('heading', { name: 'Bravissima!' })).toBeVisible();
  expect(missed).toBe(true);
  expect(rounds).toBeGreaterThanOrEqual(6);
  expect(await countAttempts(page)).toBe(saves ? before + rounds : before);
  return rounds;
}

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** Opens the parent area: holds the gate button for 3 seconds, then answers the sum. */
export async function openParent(page: Page): Promise<void> {
  await page.goto('./#/parent');
  const hold = page.getByRole('button', { name: 'Hold for 3 seconds' });
  await hold.hover();
  await page.mouse.down();
  await page.waitForTimeout(3300);
  await page.mouse.up();
  const input = page.getByLabel(/What is \w+ plus \w+\?/);
  const label = (await page.locator('label[for="gate-answer"]').textContent()) ?? '';
  const [, a, b] = label.match(/What is (\w+) plus (\w+)\?/) ?? [];
  await input.fill(String(NUMBERS.indexOf(a ?? '') + NUMBERS.indexOf(b ?? '')));
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'For parents', level: 1 })).toBeVisible();
  await expect(page.getByText('practice aid, not a diagnosis')).toBeVisible();
}

export interface PlannedForTest {
  itemId: string;
  role: string;
  stage: string | null;
}

/** Plans sessions of `gameId` with seeds 1..n through the test-build hook (nothing is played). */
export async function planSessions(
  page: Page,
  gameId: string,
  n = 20,
): Promise<PlannedForTest[][]> {
  await page.waitForFunction(() => window.__parole !== undefined);
  return page.evaluate(
    async ({ gameId, n }) => {
      const out = [];
      for (let seed = 1; seed <= n; seed++) out.push(await window.__parole?.plan(gameId, seed));
      return out as PlannedForTest[][];
    },
    { gameId, n },
  );
}
