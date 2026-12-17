import { expect, test } from '@playwright/test';
import { openParent, planSessions, startOffline } from './helpers';

test.beforeEach(async ({ page, context }) => {
  await startOffline(page, context, 'vowels');
});

/** The letter of a Suono item (`sound:n`) or the consonant of a Treno item (`build:na`). */
const consonant = (itemId: string) => (itemId.split(':')[1] ?? '').replace(/[aeiou]/g, '');

test("her class's own order (N L P R, no M): the letter games follow it, offline", async ({
  page,
}) => {
  await openParent(page);
  for (const u of ['N', 'L', 'P', 'R']) {
    await page.getByRole('button', { name: u, exact: true }).click();
  }
  await page.getByRole('button', { name: 'This week: R' }).click();
  await page.getByRole('button', { name: 'This week: Vocali: A E I O U' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'M', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.getByText('Her class is on:').locator('..')).toHaveText(/on:\s*R$/);

  for (const game of ['suono-lettera', 'treno-sillabe']) {
    const rounds = (await planSessions(page, game)).flat();
    expect(rounds.length, game).toBeGreaterThan(0);
    const played = rounds.filter((r) => r.role !== 'preview' && r.role !== 'meet');
    for (const r of played)
      expect(['', 'n', 'l', 'p', 'r'], `${game} ${r.itemId}`).toContain(consonant(r.itemId));
    // Her class's letters all come up; M only ever as the one preview, after its meet card.
    const seen = new Set(played.map((r) => consonant(r.itemId)));
    for (const c of ['n', 'l', 'p', 'r']) expect(seen, `${game} plays ${c}`).toContain(c);
    for (const r of rounds.filter((x) => consonant(x.itemId) === 'm')) {
      expect(['preview', 'meet'], `${game} ${r.itemId}`).toContain(r.role);
    }
  }

  // Both games are on her home screen.
  await page.goto('./#/');
  await expect(page.getByRole('button', { name: /Il suono della lettera/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Il treno delle sillabe/ })).toBeVisible();
});
