/**
 * S26d: learning or memorising? Home's rules offline: a due Verifica is the only thing to play,
 * her first game of the day is the one she played least, and a game she answers by heart
 * brings the Verifica forward and shows in the parent area.
 */
import { expect, type Page, test } from '@playwright/test';
import { addAttempts, openParent, setSetting, startOffline } from './helpers';

const DAY = 86_400_000;
const VOWELS = ['a', 'e', 'i', 'o', 'u'];
let n = 0;

function row(over: Record<string, unknown>) {
  n += 1;
  return {
    id: `m${n}`,
    deviceId: 'd',
    childId: 'c',
    gameId: 'suono-lettera',
    skill: 'letter-sound',
    role: 'current',
    correctFirstTry: true,
    responseMs: 1500,
    packVersion: 1,
    ...over,
  };
}

/** One session of Il suono della lettera on the 5 vowels at `start`, all right. */
const vowelSession = (start: number) =>
  VOWELS.map((v, i) => row({ ts: start + i * 20_000, itemId: `sound:${v}` }));

/** A Verifica at `start`: the 5 vowels, all right. */
const verifica = (start: number) =>
  VOWELS.map((v, i) =>
    row({
      ts: start + i * 20_000,
      gameId: 'verifica',
      skill: 'dictation',
      role: 'verifica',
      itemId: `sound:${v}`,
    }),
  );

const gameButtons = (page: Page) => page.locator('.track .menu button');

async function withRules(page: Page, rows: readonly Record<string, unknown>[]) {
  await setSetting(page, 'homeRules', true);
  await addAttempts(page, rows);
  await page.reload();
}

test('a Verifica 3 days after the last one comes before any game (offline)', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'vowels');
  const now = Date.now();
  await withRules(page, [...verifica(now - 4 * DAY), ...vowelSession(now - 3 * DAY)]);
  await expect(page.locator('[data-verifica]')).toBeVisible();
  await expect(page.locator('[data-verifica]')).toContainText('prima questa, poi si gioca');
  await expect(gameButtons(page)).toHaveCount(0);
  // The album and the calm corner stay one tap away.
  await expect(page.getByRole('button', { name: /Il mio album/ })).toBeVisible();
});

test('her first game of the day is the one she played least, then she chooses (offline)', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'vowels');
  const now = Date.now();
  // A Verifica yesterday (none due), and two sessions of Il suono della lettera.
  await withRules(page, [
    ...verifica(now - DAY - 3_600_000),
    ...vowelSession(now - DAY),
    ...vowelSession(now - DAY + 3_600_000),
  ]);
  await expect(page.locator('[data-verifica]')).toHaveCount(0);
  await expect(page.locator('.turn-note')).toBeVisible();
  await expect(gameButtons(page)).toHaveCount(1);
  await expect(gameButtons(page)).not.toContainText('Il suono della lettera');
  // Once she has played today, every open game is back.
  await addAttempts(page, vowelSession(now - 60_000));
  await page.reload();
  await expect(page.locator('.turn-note')).toHaveCount(0);
  expect(await gameButtons(page).count()).toBeGreaterThan(1);
});

test('a game answered by heart brings the Verifica forward and shows to the parents (offline)', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'vowels');
  const now = Date.now();
  // 4 sessions of the same 5 vowels, all right, after a Verifica a day and a half ago.
  await withRules(page, [
    ...verifica(now - 1.5 * DAY),
    ...[4, 3, 2, 1].flatMap((h) => vowelSession(now - h * 3_600_000)),
  ]);
  await expect(page.locator('[data-verifica]')).toBeVisible();
  await expect(gameButtons(page)).toHaveCount(0);
  await openParent(page);
  const card = page.locator('section', { has: page.locator('#p-memo') });
  await expect(card.getByTestId('memo-games')).toContainText('Il suono della lettera');
  await expect(card.getByTestId('memo-games')).toContainText('20 answers on only 5 words');
  await expect(card.getByTestId('memo-next')).toContainText('A Verifica is due');
  // Parents can switch home's rules off.
  await card.getByTestId('home-rules').click();
  await expect(card.getByTestId('home-rules')).toHaveAttribute('aria-pressed', 'false');
  await page.goto('./');
  await expect(page.locator('[data-verifica]')).toBeVisible();
  expect(await gameButtons(page).count()).toBeGreaterThan(0);
});
