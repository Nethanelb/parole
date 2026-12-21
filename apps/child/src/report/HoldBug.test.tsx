import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HoldBug } from './HoldBug';
import { PlayReport } from './PlayReport';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the 🐞 on the game screen', () => {
  it('opens only after a 3-second hold', () => {
    vi.useFakeTimers();
    const onHeld = vi.fn();
    render(<HoldBug onHeld={onHeld} />);
    const bug = screen.getByRole('button', { name: /Report a problem/ });
    // A tap does nothing.
    fireEvent.pointerDown(bug);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.pointerUp(bug);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onHeld).not.toHaveBeenCalled();
    // Held: it opens.
    fireEvent.pointerDown(bug);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onHeld).toHaveBeenCalledTimes(1);
  });

  it('can be held with the keyboard', () => {
    vi.useFakeTimers();
    const onHeld = vi.fn();
    render(<HoldBug onHeld={onHeld} />);
    const bug = screen.getByRole('button', { name: /Report a problem/ });
    fireEvent.keyDown(bug, { key: 'Enter' });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onHeld).toHaveBeenCalledTimes(1);
  });

  it('in test mode it opens with one tap', () => {
    const onHeld = vi.fn();
    render(<HoldBug onHeld={onHeld} tap />);
    const bug = screen.getByRole('button', { name: 'Report a problem' });
    expect(bug.classList.contains('tap')).toBe(true);
    fireEvent.click(bug);
    expect(onHeld).toHaveBeenCalledTimes(1);
  });

  it('the form saves a note about the round, then thanks', async () => {
    const onSave = vi.fn(async () => {});
    const onClose = vi.fn();
    render(<PlayReport game="Che lettera?" item="pane" onSave={onSave} onClose={onClose} />);
    expect(screen.getByText(/Che lettera\?, pane/)).toBeTruthy();
    const save = screen.getByRole('button', { name: 'Save and send' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'No picture' } });
    fireEvent.click(save);
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('No picture'));
    expect(await screen.findByText(/Thanks: saved/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to the game' }));
    expect(onClose).toHaveBeenCalled();
  });
});
