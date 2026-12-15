import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Calm } from './Calm';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Calm', () => {
  it('breathes in for 4 s and out for 6 s, 3 times, then says something kind', () => {
    const played: string[] = [];
    const onClose = vi.fn();
    render(
      <Calm
        onClose={onClose}
        playClip={async (id) => {
          played.push(id);
          return 'played';
        }}
      />,
    );
    expect(screen.getByText('Inspira…')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.getByText('Espira piano…')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(6000 + 10_000 * 2);
    });
    expect(screen.getByText(/Sbagliare è così che si impara/)).toBeTruthy();
    expect(played).toEqual([
      'it/ui/inspira',
      'it/ui/espira',
      'it/ui/inspira',
      'it/ui/espira',
      'it/ui/inspira',
      'it/ui/espira',
      'it/ui/bravissima-calma',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Torniamo a giocare' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('can be left at any time', () => {
    const onClose = vi.fn();
    render(<Calm onClose={onClose} playClip={async () => 'played'} />);
    fireEvent.click(screen.getByRole('button', { name: 'Esci' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
