import { expect, test } from '@playwright/test';
import { openParent, planSessions, playSession, startOffline } from './helpers';

test.beforeEach(async ({ page, context }) => {
  await startOffline(page, context, 's-t-n');
});

test('the parent gate blocks a quick tap', async ({ page }) => {
  await page.goto('./#/parent');
  await page.getByRole('button', { name: 'Hold for 3 seconds' }).click();
  await expect(page.getByText('Keep holding the button for 3 seconds.')).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(page.getByLabel(/plus/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /What has her class done/ })).toHaveCount(0);
});

test('a notebook word comes up in the next session as current, offline', async ({ page }) => {
  await openParent(page);
  await page.getByLabel('Word', { exact: true }).fill('pipa');
  await expect(page.getByLabel(/Syllables/)).toHaveValue('pi-pa');
  await page.getByText('🍕').click();
  await page.getByLabel(/She wrote/).fill('bipa');
  await page.getByRole('button', { name: 'Add to her practice' }).click();
  await expect(page.getByText('Added "pipa".')).toBeVisible();
  await expect(page.getByText('she wrote "bipa"')).toBeVisible();

  const plans = await planSessions(page, 'batti-sillabe');
  const rounds = plans.flat().filter((r) => r.itemId === 'pipa');
  expect(rounds.length).toBeGreaterThan(0);
  expect(rounds.some((r) => r.role === 'current')).toBe(true);
  expect(rounds.every((r) => r.role === 'current' || r.role === 'surewin')).toBe(true);
});

test('ticking her class units: a new learner far behind gets no preview, and the card says why', async ({
  page,
}) => {
  await openParent(page);
  const previewStages = async () =>
    new Set(
      (await planSessions(page, 'batti-sillabe'))
        .flat()
        .filter((r) => r.role === 'preview')
        .map((r) => r.stage),
    );

  // Migrated from the old class stage (s-t-n). She has mastered nothing yet, so the class is
  // several units ahead of her (S22): no preview, consolidate the oldest unit (the vowels).
  await expect(page.getByText('Her class is on:')).toBeVisible();
  expect((await previewStages()).size).toBe(0);
  await expect(page.getByTestId('frontier-plan')).toContainText('consolidating Vocali');

  // Hard C/G needs every simple consonant: ticking it ticks R D F V B too.
  await page.getByRole('button', { name: /^C e G dure/ }).click();
  await expect(page.getByText(/Also ticked, because it comes first: R, D, F, V, B/)).toBeVisible();
  await page.getByRole('button', { name: /^This week: C e G dure/ }).click();
  for (const u of ['S', 'T', 'N'])
    await page.getByRole('button', { name: `This week: ${u}` }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^This week: C e G dure/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // Still far behind: still no preview, whatever the class ticks.
  expect((await previewStages()).size).toBe(0);
  await expect(page.getByTestId('frontier')).toContainText('C e G dure');

  // Saved for good: the units survive a reload.
  await page.reload();
  await openParent(page);
  await expect(page.getByRole('button', { name: /^C e G dure/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('her word album shows the words she met, offline', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Il mio album/ }).click();
  await expect(page.getByRole('heading', { name: 'Il mio album delle parole' })).toBeVisible();
  await expect(page.getByText(/Il tuo album ti aspetta/)).toBeVisible();

  // Play one session, then the words she met are stickers.
  await page.goto('./');
  await playSession(page, /Batti le sillabe/, async (correctId, wrongFirst) => {
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  });
  await page.goto('./#/album');
  const stickers = page.locator('.sticker');
  await expect(stickers.first()).toBeVisible();
  await expect(page.getByText('Nuovo!').first()).toBeVisible();
  await expect(page.locator('main')).not.toContainText('%');
  // Next visit, nothing is new any more.
  await page.reload();
  await expect(stickers.first()).toBeVisible();
  await expect(page.getByText('Nuovo!')).toHaveCount(0);
});

test('test mode stores nothing, and clearing the history resets her answers', async ({ page }) => {
  const quale = async (correctId: string, wrongFirst: boolean) => {
    if (wrongFirst)
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).click();
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  };
  // A real session first, so there is something to clear.
  const rounds = await playSession(page, /Quale parola\?/i, quale);

  await openParent(page);
  await expect(page.getByText(`Answers stored: ${rounds}`)).toBeVisible();
  // S24: the daily dose counts today, and the wording says the diagnosis note.
  await expect(page.getByTestId('dose')).toContainText('1 of 5 days this week');
  await expect(page.getByText(/end of classe seconda/)).toBeVisible();
  await page.getByRole('button', { name: 'Test mode: off' }).click();
  await expect(page.getByRole('button', { name: /Test mode: on/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.goto('./');
  await expect(page.getByText(/non si salva niente/i)).toBeVisible();
  // Nothing new is stored in test mode.
  await playSession(page, /Quale parola\?/i, quale, false);

  await openParent(page);
  await expect(page.getByText(`Answers stored: ${rounds}`)).toBeVisible();
  await page.getByRole('button', { name: /Test mode: on/ }).click();
  await page.getByRole('button', { name: 'Clear practice history…' }).click();
  await page.getByRole('button', { name: `Everything (answers: ${rounds})` }).click();
  await page.getByRole('button', { name: 'Yes, delete them' }).click();
  await expect(page.getByText(`Answers cleared: ${rounds}.`)).toBeVisible();
  await expect(page.getByText('Answers stored: 0')).toBeVisible();
  // A clear can be undone (S19b: parents feared putting her back to zero by mistake).
  await page.getByRole('button', { name: /Undo the last clear/ }).click();
  await expect(page.getByText(`Answers stored: ${rounds}`)).toBeVisible();
  await page.getByRole('button', { name: 'Clear practice history…' }).click();
  await page.getByRole('button', { name: /^Today/ }).click();
  await page.getByRole('button', { name: 'Yes, delete them' }).click();
  await expect(page.getByText('Answers stored: 0')).toBeVisible();
  await page.goto('./');
  await expect(page.getByText(/non si salva niente/i)).toHaveCount(0);
});

test('words show in capitals by default, lower case when the parents choose it', async ({
  page,
}) => {
  await page.goto('./');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveCSS('text-transform', 'uppercase');
  // Buttons too (browsers reset text-transform on them).
  await expect(page.getByRole('button', { name: /album/i })).toHaveCSS(
    'text-transform',
    'uppercase',
  );
  await openParent(page);
  await expect(page.getByRole('heading', { name: 'Letters' })).toHaveCSS('text-transform', 'none');
  await page.getByRole('button', { name: 'lower case' }).click();
  await expect(page.locator('#p-letters ~ p[aria-live]')).toHaveText('Saved.');
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('text-transform', 'none');
});
