import { expect, test } from '@playwright/test';
import { expectNoRed, openParent, playSession, setSetting, startOffline } from './helpers';

test('home shows the next stage and a bar towards the Sfida; the parent card has the numbers', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'vowels');
  // S22g: her next step, with no "new games" count (games open one at a time).
  await expect(page.getByText(/Prossima tappa: M, P, L/)).toBeVisible();
  const button = page.getByRole('button', { name: /Il suono della lettera/ });
  await expect(button.getByRole('progressbar', { name: 'Verso la sfida' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Una o due/ })).toHaveCount(0);

  await openParent(page);
  await expect(page.getByRole('heading', { name: '📈 Next level' })).toBeVisible();
  // Il suono della lettera and (S26) Scrivi col dito both have 5 vowels at this step.
  await expect(
    page.getByText('0 of 5 good sessions, 0 of 5 secure (needs 4). 5 more good sessions to go.'),
  ).toHaveCount(2);
  // Every game is open in e2e (`setStage` opens them all).
  await expect(page.getByTestId('next-opening')).toContainText('Every game she can play');
});

test('test mode shows every game, and a later game plays at its own stage offline', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'vowels');
  await setSetting(page, 'testMode', true);
  await page.reload();
  await expect(page.getByText(/non si salva niente/i)).toBeVisible();
  for (const title of [/Una o due/, /Separa le parole/, /Leggi e trova/, /b d p q/, /Fai rima/])
    await expect(page.getByRole('button', { name: title })).toBeVisible();

  // Una o due starts at "doubles": in test mode it plays there, and stores nothing.
  await playSession(
    page,
    /Una o due/,
    async (correctId, wrongFirst) => {
      if (wrongFirst) {
        await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).click();
        await expectNoRed(page);
      }
      await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
    },
    false,
  );
});
