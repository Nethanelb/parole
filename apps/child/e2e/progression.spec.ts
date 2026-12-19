import { expect, type Page, test } from '@playwright/test';
import { expectNoRed, passDemo, planSessions, startOffline } from './helpers';

interface SessionSeen {
  /** Options on screen per scored round. */
  options: number[];
  /** Rounds shown in lower case (level 3). */
  lower: number;
  meets: number;
  /** `data-check` at the end: undefined for a normal session, else "passed" / "notYet". */
  check: string | undefined;
}

/** Plays the open session to its end screen, every answer right on the first try. */
async function playAllRight(page: Page): Promise<SessionSeen> {
  const main = page.locator('main.session');
  await expect(main).toBeVisible();
  const seen: SessionSeen = { options: [], lower: 0, meets: 0, check: undefined };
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
      seen.meets += 1;
      await meet.click();
    } else {
      await expect(main).toHaveAttribute('data-phase', 'playing');
      const correctId = (await page.locator('.game-stage').getAttribute('data-answer')) ?? '';
      expect(correctId).not.toBe('');
      seen.options.push(await page.locator('.game-stage .p-option').count());
      if ((await main.getAttribute('data-round-case')) === 'lower') seen.lower += 1;
      await page.locator(`.game-stage .p-option[aria-label="${correctId}"]`).click();
      await expect(page.locator('.reveal')).toBeVisible();
    }
    await page.waitForFunction((r) => {
      const m = document.querySelector<HTMLElement>('main.session');
      return !!m && (m.dataset.round !== r || m.dataset.phase === 'end');
    }, round);
  }
  await expect(page.getByRole('heading', { name: 'Bravissima!' })).toBeVisible();
  seen.check = (await main.getAttribute('data-check')) ?? undefined;
  return seen;
}

test('learn → play → Sfida → harder: right answers make the next sessions harder, offline', async ({
  page,
  context,
}) => {
  test.setTimeout(300_000);
  // Two sessions a day on days 0, 1, 3, 4… (S22d: 4 great sessions bring the Sfida).
  // The browser's clock moves before each session is planned (timers keep running).
  const T0 = Date.UTC(2027, 0, 4, 11);
  // A brand-new learner at the vowels: the parents' phone test only ever showed A E I O U L P.
  // The parents set the class on day 0 (so it doesn't drift ahead, S22).
  await startOffline(page, context, 'vowels', T0);
  const DAYS = [0, 0, 1, 1, 3, 3, 4, 4, 5, 5, 6, 6];
  const setDay = (n: number) =>
    page.clock.setFixedTime(T0 + (DAYS[n] as number) * 86_400_000 + n * 600_000);
  await setDay(0);
  await page.getByRole('button', { name: /Il suono della lettera/ }).click();

  const sessions: SessionSeen[] = [];
  for (let n = 0; n < DAYS.length; n++) {
    const seen = await playAllRight(page);
    sessions.push(seen);
    await expectNoRed(page);
    if (seen.check === 'passed' || n === DAYS.length - 1) break;
    await setDay(n + 1);
    await page.getByRole('button', { name: 'Ancora!' }).click();
  }

  // The first session is the easy one: 3 letters to pick from, capitals.
  expect(sessions[0]?.check).toBeUndefined();
  expect(sessions[0]?.options.every((n) => n === 3)).toBe(true);
  expect(sessions[0]?.lower).toBe(0);

  // S22d: the Sfida comes after 4 great sessions (all right), not before.
  expect(sessions.slice(0, 4).every((x) => x.check === undefined)).toBe(true);
  expect(sessions).toHaveLength(5);

  // Then the session is a short check, and passing it says so.
  const check = sessions.at(-1);
  expect(check?.check).toBe('passed');
  expect(check?.options).toHaveLength(5);
  expect(check?.meets).toBe(0);
  await expect(page.getByText(/Sfida superata/)).toBeVisible();

  // S22g: a Sfida makes the game harder; new letters come only from her Verifica, so M P L
  // are still not current letters (at most one preview).
  const plans = await planSessions(page, 'suono-lettera', 10);
  const current = plans.flat().filter((r) => r.role === 'current' || r.role === 'surewin');
  const mpl = ['sound:m', 'sound:p', 'sound:l'];
  expect(current.some((r) => mpl.includes(r.itemId))).toBe(false);

  // And it is harder than the first session: the vowels she knows well come with 4 letters to
  // choose from and in lower case.
  await page.getByRole('button', { name: 'Ancora!' }).click();
  const after = await playAllRight(page);
  const harder = sessions.slice(1).concat(after);
  expect(harder.some((s) => s.options.some((n) => n === 4) || s.lower > 0)).toBe(true);
});
