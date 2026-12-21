import { expect, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

// The lesson says every card's clips before ▶️ shows: it takes a while.
test.setTimeout(240_000);

test('Dura o dolce? plays a whole session in airplane mode', async ({ page, context }) => {
  // CHE CHI taught too: both kinds of rounds (🪨 / 🍬, and CHI or CI?).
  await startOffline(page, context, 'ch-gh');
  await playSession(page, /Dura o dolce/, async (correctId, wrongFirst) => {
    const read = (await page.locator('.game-stage .dd-answers').count()) > 0;
    if (read) {
      // The word is written with its start boxed; no picture before the answer.
      await expect(page.locator('.game-stage .dd-start')).toBeVisible();
      await expect(page.locator('.game-stage .dd-pic img')).toHaveCount(0);
      await expect(page.locator('.game-stage .dd-answer')).toHaveCount(2);
      if (wrongFirst) {
        await page
          .locator(`.game-stage [data-choice]:not([data-choice="${correctId}"]) button`)
          .click();
        await expect(page.locator('.hint')).toBeVisible();
        await expectNoRed(page);
      }
      await page.locator(`.game-stage [data-choice="${correctId}"] button`).click();
      return;
    }
    if (wrongFirst) {
      await page.locator(`.game-stage .p-option:not([aria-label="${correctId}"])`).first().click();
      await expect(page.locator('.hint')).toBeVisible();
      await expectNoRed(page);
    }
    await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
  });
});

test('Dura o dolce? teaches every combination first, then offers the lesson again', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'ch-gh');
  // Her first session: the whole lesson (stepped through by playSession), then the rounds.
  await playSession(page, /Dura o dolce/, async (correctId) => {
    const read = (await page.locator('.game-stage .dd-answers').count()) > 0;
    await page
      .locator(
        read
          ? `.game-stage [data-choice="${correctId}"] button`
          : `.game-stage .p-option[aria-label="${correctId}"]`,
      )
      .click();
  });

  // The next session: 📖 the lesson again, or ▶️ play.
  await page.goto('./');
  await page.getByRole('button', { name: /Dura o dolce/ }).click();
  await expect(page.locator('[data-lesson-offer]')).toBeVisible();
  await page.locator('[data-lesson-review]').click();
  const lesson = page.locator('.dd-lesson');
  await expect(lesson).toBeVisible();
  // Every start, C then G, hard ones first, then a summary for each letter.
  const seen: string[] = [];
  for (let i = 0; i < 40; i++) {
    const card = lesson.locator('.dd-card');
    const summary = lesson.locator('.dd-summary');
    await expect(card.or(summary).first()).toBeVisible();
    if (await card.isVisible()) seen.push((await card.getAttribute('data-start')) ?? '');
    else seen.push(`summary:${await summary.getAttribute('data-summary')}`);
    await expectNoRed(page);
    const go = page.locator('[data-howto-go]');
    const next = page.locator('[data-lesson-next]');
    await expect(go.or(next).first()).toBeVisible({ timeout: 20_000 });
    if (await go.isVisible()) {
      await go.click();
      break;
    }
    await next.click();
  }
  expect(seen).toEqual([
    'ca',
    'co',
    'cu',
    'che',
    'chi',
    'ce',
    'ci',
    'summary:c',
    'ga',
    'go',
    'gu',
    'ghe',
    'ghi',
    'ge',
    'gi',
    'summary:g',
  ]);
  await expect(lesson).toBeHidden();
  await expect(page.locator('.game-stage')).toBeVisible();
});
