import { expect, type Page, test } from '@playwright/test';
import { startOffline } from './helpers';

/** S22f: every game shows how to play; guessing replays it, then hands over to another game. */

async function waitForDemoEnd(page: Page) {
  await page.locator('[data-howto-go]').click({ timeout: 20_000 });
  await expect(page.locator('.howto')).toBeHidden();
}

test('a demo plays offline: a hand plays a round, ▶️ starts, ❓ shows it again', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 's-t-n');
  await page.getByRole('button', { name: /Quale parola/ }).click();
  const demo = page.locator('.howto');
  await expect(demo).toBeVisible();
  await expect(page.locator('.howto-hand')).toBeVisible({ timeout: 10_000 });
  await expect(demo.locator('.reveal-star')).toBeVisible({ timeout: 10_000 });
  await waitForDemoEnd(page);
  // Her turn: a real round, then ❓ brings the demo back and the round goes on after it.
  const round = await page.locator('main.session').getAttribute('data-round');
  await page.getByRole('button', { name: 'Come si gioca' }).click();
  await expect(demo).toBeVisible();
  await waitForDemoEnd(page);
  await expect(page.locator('main.session')).toHaveAttribute('data-round', round ?? '');
});

test('guessing replays the demo, then the game rests and another is offered', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 's-t-n');
  await page.getByRole('button', { name: /Quale parola/ }).click();
  const main = page.locator('main.session');
  let demos = 0;
  for (let guard = 0; guard < 30; guard++) {
    if ((await main.getAttribute('data-phase')) === 'end') break;
    const round = (await main.getAttribute('data-round')) ?? '';
    if (await page.locator('.howto').isVisible()) {
      demos += 1;
      await waitForDemoEnd(page);
      continue;
    }
    const meet = page.getByRole('button', { name: /Ho capito/ });
    if (await meet.isVisible()) await meet.click();
    else {
      // Tapping at random: a wrong picture straight away, then the right one.
      const correctId = (await page.locator('.game-stage').getAttribute('data-answer')) ?? '';
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    }
    await page.waitForFunction((r) => {
      const m = document.querySelector<HTMLElement>('main.session');
      const demo = document.querySelector('.howto');
      return !!m && (m.dataset.round !== r || m.dataset.phase === 'end' || !!demo);
    }, round);
  }
  // The first demo (her first session) and one more for guessing.
  expect(demos).toBe(2);
  const offer = page.locator('[data-next-game]');
  await expect(offer).toBeVisible();
  await expect(offer).toContainText('Ora giochiamo a');
  await expect(page.getByRole('button', { name: 'Ancora!' })).toHaveCount(0);
  const next = (await offer.getAttribute('data-next-game')) ?? '';
  expect(next).not.toBe('quale-parola');
  await offer.click();
  await expect(page).toHaveURL(new RegExp(`#/play/${next}$`));
  await expect(page.locator('main.session')).toBeVisible();
  // Home no longer shows Quale parola today: it rests.
  await page.goto('./#/');
  await expect(page.getByRole('heading', { name: 'Parole', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /Quale parola/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Batti le sillabe/ })).toBeVisible();
});
