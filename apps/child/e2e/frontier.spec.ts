import { expect, test } from '@playwright/test';
import { addAttempts, openParent, planSessions, setSetting, startOffline } from './helpers';

const DAY = 86_400_000;

/** Answers that make each vowel strictly mastered: right on days 0, 1 and 3 (S21). */
function vowelsMastered(from: number) {
  return ['a', 'e', 'i', 'o', 'u'].flatMap((v) =>
    [0, 1, 3].map((d) => ({
      id: `e2e-${v}-${d}`,
      deviceId: 'd',
      childId: 'c',
      ts: from + d * DAY,
      gameId: 'suono-lettera',
      skill: 'letter-sound',
      itemId: `sound:${v}`,
      role: 'current',
      correctFirstTry: true,
      tries: 1,
      responseMs: 1500,
      packVersion: 1,
    })),
  );
}

test('a class 3 units ahead of her: no preview rounds, she practises the oldest unit, offline', async ({
  page,
  context,
}) => {
  await startOffline(page, context, 'vowels');
  // She has the vowels; her class has also done M P L S. Since the word bank (S22b) M has
  // enough words to count, so M is the oldest unit she hasn't mastered.
  await addAttempts(page, vowelsMastered(Date.now() - 10 * DAY));
  await setSetting(page, 'schoolUnits', {
    taught: ['vowels', 'm', 'p', 'l', 's'],
    newest: ['s'],
    setBy: 'parent',
    ts: Date.now(),
  });
  // S22g: her own step (her Verifiche) has the class's letters too, but M isn't solid yet.
  await setSetting(page, 'myStep', {
    units: ['vowels', 'm', 'p', 'l', 's'],
    since: Date.now(),
    setBy: 'verifica',
  });
  await page.reload();

  // Word games: no preview, and the rounds aimed at her are M words (the oldest unmastered unit;
  // the test pack holds only amo and ama, so they come as current or sure-win rounds).
  const listening = (await planSessions(page, 'quale-parola')).flat();
  expect(listening.length).toBeGreaterThan(0);
  expect(listening.filter((r) => r.role === 'preview')).toEqual([]);
  const words = (await planSessions(page, 'costruisci-parola')).flat();
  const focus = words.filter((r) => r.role === 'current' || r.role === 'surewin');
  expect(focus.length).toBeGreaterThan(0);
  for (const r of focus) expect(['amo', 'ama']).toContain(r.itemId);

  // A letter game: no preview either, and M comes up more than any other letter.
  const letters = (await planSessions(page, 'suono-lettera')).flat();
  expect(letters.filter((r) => r.role === 'preview')).toEqual([]);
  const count = (id: string) => letters.filter((r) => r.itemId === id).length;
  for (const other of ['sound:p', 'sound:l', 'sound:s'])
    expect(count('sound:m')).toBeGreaterThan(count(other));

  // The parents see why, in plain words.
  await openParent(page);
  const card = page.getByTestId('frontier');
  await expect(card).toContainText('Solid for her: Vocali');
  await expect(page.getByTestId('frontier-plan')).toContainText(
    'consolidating M before anything new',
  );
});
