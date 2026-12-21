import { expect, type Page, test } from '@playwright/test';
import {
  addAttempts,
  expectNoRed,
  openParent,
  passDemo,
  planSessions,
  startOffline,
} from './helpers';

const WEAK = 'n';
const DAY = 86_400_000;

/**
 * Every letter before N strictly mastered (right on days 0, 1 and 3, S21), so N is the letter
 * she is working on. Without it, a fresh phone at S T N consolidates the vowels first and N
 * came up only by luck (the test failed most runs from 2026-12-21).
 */
function earlierLettersMastered(from: number) {
  return ['a', 'e', 'i', 'o', 'u', 'm', 'p', 'l', 's', 't'].flatMap((v) =>
    [0, 1, 3].map((d) => ({
      id: `e2e-${v}-${d}`,
      deviceId: 'd',
      childId: 'c',
      ts: from + d * DAY,
      gameId: 'suono-lettera',
      skill: 'letter-sound',
      itemId: `sound:${v}`,
      role: 'current',
      correctFirstTry: true,
      tries: 1,
      responseMs: 1500,
      packVersion: 1,
    })),
  );
}

/** Rounds of the weak letter among the scored rounds of planned sessions. */
async function weakRounds(page: Page): Promise<number> {
  const plans = await planSessions(page, 'suono-lettera', 20);
  return plans.flat().filter((r) => r.role !== 'meet' && r.itemId === `sound:${WEAK}`).length;
}

/**
 * Plays one Il suono della lettera session: the weak letter is always answered wrong first (then
 * right), every other letter right. Returns the example words its hints showed.
 */
async function playMissingWeak(page: Page): Promise<string[]> {
  await page.getByRole('button', { name: /Il suono della lettera/ }).click();
  const main = page.locator('main.session');
  await expect(main).toBeVisible();
  const words: string[] = [];
  for (let guard = 0; guard < 30; guard++) {
    if ((await main.getAttribute('data-phase')) === 'end') break;
    const round = (await main.getAttribute('data-round')) ?? '';
    // The demo (first session, or again if she seems to guess: S22f).
    if (await page.locator('.howto').isVisible()) {
      await passDemo(page);
      continue;
    }
    const meet = page.getByRole('button', { name: /Ho capito/ });
    if (await meet.isVisible()) {
      await meet.click();
    } else {
      await expect(main).toHaveAttribute('data-phase', 'playing');
      const correctId = (await page.locator('.game-stage').getAttribute('data-answer')) ?? '';
      if (correctId === WEAK) {
        await page
          .locator(`.game-stage .p-option:not([aria-label="${correctId}"])`)
          .first()
          .click();
        const hint = (await page.locator('.hint').textContent()) ?? '';
        const word = hint.match(/all'inizio di (\S+?)\./)?.[1];
        expect(word?.startsWith(WEAK)).toBe(true);
        if (word) words.push(word);
        await expectNoRed(page);
      }
      await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
      await expect(page.locator('.reveal')).toBeVisible();
    }
    await page.waitForFunction((r) => {
      const m = document.querySelector<HTMLElement>('main.session');
      return !!m && (m.dataset.round !== r || m.dataset.phase === 'end');
    }, round);
  }
  await expect(page.getByRole('heading', { name: 'Bravissima!' })).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  return words;
}

test('misses on one letter: it comes up more, with different example words, and parents see it', async ({
  page,
  context,
}) => {
  test.setTimeout(300_000);
  await startOffline(page, context, 's-t-n');
  await addAttempts(page, earlierLettersMastered(Date.now() - 10 * DAY));
  await page.reload();
  const before = await weakRounds(page);

  // Play until she has missed N at least twice and seen two different example words.
  const words = new Set<string>();
  let misses = 0;
  for (let n = 0; n < 8 && (misses < 2 || words.size < 2); n++) {
    const seen = await playMissingWeak(page);
    misses += seen.length;
    for (const w of seen) words.add(w);
  }
  expect(misses).toBeGreaterThanOrEqual(2);
  expect(words.size).toBeGreaterThanOrEqual(2);

  // The next sessions lean towards N.
  const after = await weakRounds(page);
  expect(after).toBeGreaterThan(before);

  // The parents see it: N needs practice, and it is what the app focuses on next.
  await openParent(page);
  const card = page.locator('section', {
    has: page.getByRole('heading', { name: /How she is learning/ }),
  });
  await expect(card.getByTestId('focus')).toContainText('N');
  await expect(card.locator(`tr[data-letter="${WEAK}"]`)).toContainText('needs practice');
  await expect(card.getByText('Week by week')).toBeVisible();
});
