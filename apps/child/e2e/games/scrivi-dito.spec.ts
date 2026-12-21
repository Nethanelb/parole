import { expect, type Page, test } from '@playwright/test';
import { expectNoRed, playSession, startOffline } from '../helpers';

type Point = [number, number];

/** Moves the mouse along `pts` (box units, 0–100) over the pad: a scripted finger. */
async function drawOnPad(page: Page, pts: readonly Point[]) {
  const box = await page.locator('.game-stage .p-trace-pad').boundingBox();
  if (!box) throw new Error('no pad');
  const at = ([x, y]: Point) => [box.x + (x / 100) * box.width, box.y + (y / 100) * box.height];
  const [x0, y0] = at(pts[0] as Point);
  await page.mouse.move(x0 as number, y0 as number);
  await page.mouse.down();
  for (const p of pts.slice(1)) {
    const [x, y] = at(p);
    await page.mouse.move(x as number, y as number, { steps: 6 });
  }
  await page.mouse.up();
}

test('Scrivi col dito: she traces her capitals stroke by stroke in airplane mode', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'm-p-l');
  await playSession(page, /Scrivi col dito/, async (correctId, wrongFirst) => {
    expect(correctId).toBe('traced');
    const trace = page.locator('.game-stage .p-trace');
    const pad = page.locator('.game-stage .p-trace-pad');
    await expect(pad).toHaveAttribute('aria-label', /Scrivi la lettera [A-Z] col dito/);
    const strokes = JSON.parse((await pad.getAttribute('data-strokes')) ?? '[]') as Point[][];
    expect(strokes.length).toBeGreaterThan(0);
    if (wrongFirst) {
      // A line nowhere near the first stroke just fades: a gentle hint, never red.
      await drawOnPad(page, [
        [5, 95],
        [40, 97],
        [95, 96],
      ]);
      await expect(page.locator('.hint')).toContainText('punto verde');
      await expectNoRed(page);
      await expect(trace).toHaveAttribute('data-done', '0');
    }
    for (const [i, stroke] of strokes.entries()) {
      await drawOnPad(page, stroke);
      if (i < strokes.length - 1) await expect(trace).toHaveAttribute('data-done', String(i + 1));
    }
  });
});
