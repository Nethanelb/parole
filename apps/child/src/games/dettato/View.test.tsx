import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildRound } from './round';
import { DettatoView, RESET_MS } from './View';

afterEach(cleanup);

const pack = loadLanguage('it');
const mano = pack.words.find((w) => w.id === 'mano') as Word;
const tap = (letter: string) =>
  fireEvent.click(
    screen
      .getAllByRole('button', { name: letter })
      .find((b) => !b.hasAttribute('disabled')) as HTMLElement,
  );

describe('DettatoView', () => {
  it('reports the spelling, so a wrong one becomes the wrong choice', () => {
    vi.useFakeTimers();
    const round = buildRound(mano, { pack, rng: createRng(1) });
    const onAnswer = vi.fn(() => 'retry' as const);
    render(<DettatoView round={round} onAnswer={onAnswer} playClip={async () => 'played'} />);
    const wrong = round.tiles.find((t) => t.id.startsWith('d'))?.letter ?? '';
    for (const l of [wrong, 'a', 'n', 'o']) tap(l);
    expect(onAnswer).toHaveBeenCalledWith(`${wrong}ano`);
    expect(screen.getByRole('list', { name: 'La parola' }).className).toContain('shake');
    act(() => {
      vi.advanceTimersByTime(RESET_MS);
    });
    expect(screen.getAllByText('vuoto')).toHaveLength(4);
    vi.useRealTimers();
  });

  it('undo takes back the last letter', () => {
    const round = buildRound(mano, { pack, rng: createRng(1) });
    const onAnswer = vi.fn(() => 'correct' as const);
    render(<DettatoView round={round} onAnswer={onAnswer} playClip={async () => 'played'} />);
    const undo = screen.getByRole('button', { name: "Cancella l'ultima lettera" });
    expect(undo.hasAttribute('disabled')).toBe(true);
    tap('m');
    tap('o');
    fireEvent.click(undo);
    expect(screen.getAllByText('vuoto')).toHaveLength(3);
    for (const l of ['a', 'n', 'o']) tap(l);
    expect(onAnswer).toHaveBeenCalledOnce();
    expect(onAnswer).toHaveBeenCalledWith('mano');
  });
});
