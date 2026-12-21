import { expect, type Page, test } from '@playwright/test';
import {
  addAttempts,
  countAttempts,
  openParent,
  passDemo,
  setStage,
  startOffline,
} from './helpers';

const DAY = 86_400_000;
const VOWELS = ['a', 'e', 'i', 'o', 'u'];

/** `sessions` sessions of Il suono della lettera on the vowels, all right, a day apart. */
function vowelSessions(sessions: number, end = Date.now() - 60_000) {
  return Array.from({ length: sessions }, (_, s) =>
    VOWELS.map((v, i) => ({
      id: `v${s}-${i}`,
      deviceId: 'd',
      childId: 'c',
      ts: end - (sessions - s) * DAY + i * 20_000,
      gameId: 'suono-lettera',
      skill: 'letter-sound',
      itemId: `sound:${v}`,
      role: 'current',
      correctFirstTry: true,
      responseMs: 1500,
      packVersion: 1,
    })),
  ).flat();
}

/** Types each round's answer with the tiles; checks the neutral "ok, avanti" after each. */
async function playVerifica(page: Page) {
  const main = page.locator('main.verifica');
  await page.locator('[data-verifica-go]').click();
  for (let n = 0; n < 20; n++) {
    if ((await main.getAttribute('data-phase')) === 'end') return;
    const round = (await main.getAttribute('data-round')) ?? '';
    const answer = (await page.locator('.game-stage').getAttribute('data-answer')) ?? '';
    expect(answer).not.toBe('');
    for (const letter of Array.from(answer)) {
      await page
        .locator(`.game-stage .p-tile[aria-label="${letter}"]:not(:disabled)`)
        .first()
        .click();
    }
    await expect(page.locator('.verifica-next')).toBeVisible();
    await expect(main).not.toContainText(/[✗✘❌]|Quasi|Riprova/);
    await page.waitForFunction((r) => {
      const m = document.querySelector<HTMLElement>('main.verifica');
      return !!m && (m.dataset.round !== r || m.dataset.phase === 'end');
    }, round);
  }
}

test('a Verifica offline: no score for her, a pass opens her next letters', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'vowels');
  await addAttempts(page, vowelSessions(3));
  await page.reload();
  // Home suggests it (never done one); reading games wait for her letters.
  await expect(page.locator('[data-verifica]')).toBeVisible();
  await expect(page.getByText(/Prossima tappa: M, P, L/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Dettato magico/ })).toHaveCount(0);
  const before = await countAttempts(page);
  await page.locator('[data-verifica]').click();
  await playVerifica(page);
  // She picks a sticker; she never sees a score.
  await expect(page.getByText('Hai finito! Bravissima.')).toBeVisible();
  await expect(page.locator('main.verifica')).not.toContainText(/\d+\s*(di|of|\/)\s*\d+/);
  await page
    .getByRole('button', { name: /^Adesivo / })
    .first()
    .click();
  // 10 learned + 2 next-step rounds, all in her log.
  expect(await countAttempts(page)).toBe(before + 12);
  await page
    .getByRole('button', { name: /Menu|Home|giochi/i })
    .first()
    .click();
  // Passed: her step is M P L now, so Dettato is there and the next step is S T N.
  await expect(page.getByText(/Prossima tappa: S, T, N/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Dettato magico/ })).toBeVisible();
  // Done this week: no more suggestion.
  await expect(page.locator('[data-verifica]')).toHaveCount(0);
  // The parents see the score and the date.
  await openParent(page);
  await expect(page.getByTestId('verifica-results')).toContainText('10 of 10: passed');
});

test('games open one at a time: 2 good sessions of the newest open the next, with its demo', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'vowels');
  // A fresh phone: no open games stored yet.
  await setStage(page, 'vowels', Date.now(), { games: null });
  await page.reload();
  await expect(page.getByRole('button', { name: /Il suono della lettera/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Scrivi col dito/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /La prima vocale/ })).toHaveCount(0);
  await addAttempts(page, vowelSessions(2));
  await page.reload();
  // S26: Scrivi col dito comes right after the letter sounds.
  await expect(page.getByRole('button', { name: /Scrivi col dito/ })).toBeVisible();
  // Still one at a time: La prima vocale waits for Scrivi col dito's good sessions.
  await expect(page.getByRole('button', { name: /La prima vocale/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Scrivi col dito/ }).click();
  expect(await passDemo(page)).toBe(true);
});
