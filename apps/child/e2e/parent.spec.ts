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
  await expect(page.getByRole('heading', { name: 'Class stage' })).toHaveCount(0);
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

test('changing the class stage changes the preview words', async ({ page }) => {
  await openParent(page);
  const stage = page.getByLabel('What is her class learning now?');
  const previewStages = async () =>
    new Set(
      (await planSessions(page, 'batti-sillabe'))
        .flat()
        .filter((r) => r.role === 'preview')
        .map((r) => r.stage),
    );

  await stage.selectOption('m-p-l');
  await expect(page.getByText('Saved.')).toBeVisible();
  const early = await previewStages();
  expect(early.size).toBeGreaterThan(0);
  for (const s of early) expect(['s-t-n', 'r-d-f-v-b']).toContain(s);

  await stage.selectOption('r-d-f-v-b');
  const later = await previewStages();
  expect(later.size).toBeGreaterThan(0);
  for (const s of later) expect(['c-g-hard', 'c-g-soft']).toContain(s);

  // Saved for good: the stage survives a reload.
  await page.reload();
  await openParent(page);
  await expect(page.getByLabel('What is her class learning now?')).toHaveValue('r-d-f-v-b');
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
