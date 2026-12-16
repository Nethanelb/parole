import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildRound } from './round';
import { CostruisciView, RESET_MS } from './View';

afterEach(cleanup);

const pack = loadLanguage('it');
const mano = pack.words.find((w) => w.id === 'mano') as Word;

describe('CostruisciView', () => {
  it('fills the slots in tap order, says each syllable, and resets after a wrong order', () => {
    vi.useFakeTimers();
    const round = buildRound(mano, { pack, rng: createRng(1) });
    const onAnswer = vi.fn(() => 'retry' as const);
    const playClip = vi.fn(async () => 'played' as const);
    render(<CostruisciView round={round} onAnswer={onAnswer} playClip={playClip} />);

    // Dealt out of order, so tapping them left to right is wrong.
    const [first, second] = round.tiles;
    fireEvent.click(screen.getByRole('button', { name: first?.text }));
    expect(playClip).toHaveBeenCalledWith(`it/syllable/${first?.text}`);
    expect(screen.getByRole('button', { name: first?.text }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: second?.text }));
    expect(onAnswer).toHaveBeenCalledWith(`${first?.text}-${second?.text}`);
    expect(screen.getByRole('list', { name: 'La parola' }).className).toContain('shake');

    act(() => {
      vi.advanceTimersByTime(RESET_MS);
    });
    expect(screen.getAllByText('vuoto')).toHaveLength(2);
    expect(screen.getByRole('button', { name: first?.text }).hasAttribute('disabled')).toBe(false);
    vi.useRealTimers();
  });

  it('takes back a syllable put in the wrong place (S19b)', () => {
    const round = buildRound(mano, { pack, rng: createRng(1) });
    const onAnswer = vi.fn(() => 'correct' as const);
    render(<CostruisciView round={round} onAnswer={onAnswer} playClip={async () => 'played'} />);
    const undo = screen.getByRole('button', { name: "Togli l'ultima sillaba" });
    expect(undo.hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'no' }));
    fireEvent.click(undo);
    expect(screen.getAllByText('vuoto')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'no' }).hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'ma' }));
    fireEvent.click(screen.getByRole('button', { name: 'no' }));
    expect(onAnswer).toHaveBeenCalledWith('ma-no');
  });

  it('reports the right order', () => {
    const round = buildRound(mano, { pack, rng: createRng(1) });
    const onAnswer = vi.fn(() => 'correct' as const);
    render(<CostruisciView round={round} onAnswer={onAnswer} playClip={async () => 'played'} />);
    fireEvent.click(screen.getByRole('button', { name: 'ma' }));
    fireEvent.click(screen.getByRole('button', { name: 'no' }));
    expect(onAnswer).toHaveBeenCalledWith('ma-no');
  });
});
