import { loadLanguage } from '@parole/content';
import {
  type Attempt,
  applyAttempt,
  createRng,
  emptyProgress,
  type Progress,
  type VerificaResult,
} from '@parole/core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attempt } from '../data/testing';
import { VerificaRunner } from './VerificaScreen';
import { type LoadedVerifica, planVerifica, verificaItems } from './verifica';

afterEach(cleanup);
const pack = loadLanguage('it');
const at = (stageId: string) => ({ stageId, setBy: 'parent' as const, ts: 0 });

function played(ids: readonly string[]): Progress {
  return ids.reduce(
    (p, itemId) => applyAttempt(p, attempt({ itemId, gameId: 'suono-lettera' })),
    emptyProgress(),
  );
}

describe('planVerifica (S22g)', () => {
  it('at the vowels: 10 rounds of the vowels she has learned, then 2 of M P L letters', () => {
    const progress = played(['sound:a', 'sound:e', 'sound:i', 'sound:o', 'sound:u']);
    const rounds = planVerifica(pack, progress, at('vowels'), createRng(3));
    const learned = rounds.filter((r) => !r.next).map((r) => r.itemId);
    expect(learned).toHaveLength(10);
    expect(new Set(learned)).toEqual(
      new Set(['sound:a', 'sound:e', 'sound:i', 'sound:o', 'sound:u']),
    );
    const next = rounds.filter((r) => r.next).map((r) => r.itemId);
    expect(next).toHaveLength(2);
    for (const id of next) expect(['sound:m', 'sound:p', 'sound:l']).toContain(id);
  });

  it('nothing learned yet: no Verifica', () => {
    expect(planVerifica(pack, emptyProgress(), at('vowels'), createRng(1))).toEqual([]);
  });

  it('never asks a letter or word she has not reached', () => {
    const progress = played(['sound:a', 'sound:s', 'sound:m']);
    const rounds = planVerifica(pack, progress, at('m-p-l'), createRng(2));
    expect(rounds.filter((r) => !r.next).map((r) => r.itemId)).not.toContain('sound:s');
  });
});

describe('VerificaRunner (S22g)', () => {
  function setup(rounds: LoadedVerifica['rounds']) {
    const items = verificaItems(pack);
    const loaded = {
      pack,
      progress: emptyProgress(),
      rounds,
      items,
      known: ['a', 'e', 'i', 'o', 'u'],
      rng: createRng(1),
      ids: { childId: 'c', deviceId: 'd' },
      testMode: false,
      positions: {} as LoadedVerifica['positions'],
    } satisfies LoadedVerifica;
    const saved: Attempt[] = [];
    const ended: VerificaResult[] = [];
    const playClip = vi.fn(async () => 'played' as const);
    render(
      <VerificaRunner
        loaded={loaded}
        playClip={playClip}
        playSequence={async (ids) => ids.map(() => 'played' as const)}
        nextMs={0}
        record={async (a) => saved.push(a)}
        onEnd={async (r) => ended.push(r)}
        onSticker={async () => undefined}
      />,
    );
    return { saved, ended, playClip };
  }

  const tiles = () => [...document.querySelectorAll<HTMLButtonElement>('.p-tile')];
  const tap = (letter: string) => {
    const tile = tiles().find((b) => b.getAttribute('aria-label') === letter);
    if (!tile) throw new Error(`no tile ${letter}`);
    fireEvent.click(tile);
  };
  /** A tile that isn't the answer. */
  const wrong = (answer: string) =>
    tiles()
      .find((b) => b.getAttribute('aria-label') !== answer)
      ?.getAttribute('aria-label') ?? '';

  it('one try each, no hint, no red: a wrong letter moves on like a right one', async () => {
    const rounds = [
      { itemId: 'sound:a', next: false },
      { itemId: 'sound:m', next: true },
      { itemId: 'sound:e', next: false },
    ];
    const { saved, ended } = setup(rounds);
    fireEvent.click(screen.getByRole('button', { name: /Via!/ }));
    const miss = wrong('a');
    tap(miss);
    await screen.findByText(/Ok, avanti!/);
    expect(document.body.textContent).not.toMatch(/[✗✘❌]|Quasi|Riprova/);
    await waitFor(() => expect(saved).toHaveLength(1));
    await waitFor(() => tap('m'));
    await waitFor(() => expect(saved).toHaveLength(2));
    await waitFor(() => tap('e'));
    await waitFor(() => expect(ended).toHaveLength(1));
    expect(saved.map((a) => [a.itemId, a.role, a.correctFirstTry])).toEqual([
      ['sound:a', 'verifica', false],
      ['sound:m', 'preview', true],
      ['sound:e', 'verifica', true],
    ]);
    expect(saved[0]?.wrongChoice).toBe(miss);
    // Too short to pass; she sees no score, only a sticker to pick.
    expect(ended[0]).toMatchObject({ right: 1, total: 2, passed: false });
    expect(screen.getByText('Hai finito! Bravissima.')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/1 di 2|1 of 2|\d+\s*\/\s*\d+/);
    expect(screen.getAllByRole('button', { name: /^Adesivo / })).toHaveLength(3);
  });

  it('nothing learned yet: a gentle note, no rounds', () => {
    setup([]);
    expect(screen.getByText(/Prima giochiamo un po'/)).toBeTruthy();
  });
});
