import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Gate } from './Gate';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const hold = () => screen.getByRole('button', { name: /Hold for 3 seconds|Keep holding/ });

describe('Gate', () => {
  it('blocks a quick tap', () => {
    const onUnlock = vi.fn();
    render(<Gate onUnlock={onUnlock} onBack={() => {}} makeSum={() => ({ a: 7, b: 5 })} />);
    fireEvent.pointerDown(hold());
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.pointerUp(hold());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByLabelText(/plus/)).toBeNull();
    expect(screen.getByText(/Keep holding the button/)).toBeTruthy();
    expect(onUnlock).not.toHaveBeenCalled();
  });

  it('asks a sum in words after a 3-second hold, and unlocks on the right answer', () => {
    const onUnlock = vi.fn();
    const sums = [
      { a: 7, b: 5 },
      { a: 2, b: 3 },
    ];
    render(
      <Gate onUnlock={onUnlock} onBack={() => {}} makeSum={() => sums.shift() ?? { a: 4, b: 4 }} />,
    );
    fireEvent.pointerDown(hold());
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    const input = screen.getByLabelText('What is seven plus five?');
    fireEvent.input(input, { target: { value: '11' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    expect(onUnlock).not.toHaveBeenCalled();
    const next = screen.getByLabelText('What is two plus three?');
    fireEvent.input(next, { target: { value: '5' } });
    fireEvent.submit(next.closest('form') as HTMLFormElement);
    expect(onUnlock).toHaveBeenCalledOnce();
  });

  it('works from the keyboard: hold Enter for 3 seconds', () => {
    render(<Gate onUnlock={() => {}} onBack={() => {}} makeSum={() => ({ a: 9, b: 9 })} />);
    fireEvent.keyDown(hold(), { key: 'Enter' });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByLabelText('What is nine plus nine?')).toBeTruthy();
  });
});
