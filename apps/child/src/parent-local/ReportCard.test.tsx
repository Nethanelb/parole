import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReportCard, type ReportCardProps } from './ReportCard';

afterEach(cleanup);

function props(over: Partial<ReportCardProps> = {}): ReportCardProps {
  return {
    rounds: [{ id: '7', label: '10:42 · Che lettera? · pane ✗' }],
    reports: [],
    online: true,
    onSave: vi.fn(async () => {}),
    onWeek: vi.fn(async () => {}),
    onSend: vi.fn(async () => {}),
    onCopy: vi.fn(async () => true),
    onRemove: vi.fn(async () => {}),
    ...over,
  };
}

describe('ReportCard', () => {
  it('saves a note about the chosen round', async () => {
    const p = props();
    render(<ReportCard {...p} />);
    const save = screen.getByRole('button', { name: 'Save report' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Which round?'), { target: { value: '7' } });
    fireEvent.input(screen.getByLabelText('What went wrong?'), {
      target: { value: 'No sound' },
    });
    fireEvent.click(save);
    await waitFor(() => expect(p.onSave).toHaveBeenCalledWith('No sound', '7'));
    expect(await screen.findByText(/Saved\. Send it below/)).toBeTruthy();
  });

  it('lists saved reports; Send waits for a connection, Copy and Delete do not', async () => {
    const row = {
      id: 3,
      ts: Date.UTC(2026, 11, 17, 9),
      kind: 'problem' as const,
      text: 't',
      summary: 'No sound',
    };
    const p = props({ reports: [row], online: false });
    render(<ReportCard {...p} />);
    expect(screen.getByText('Reports on this phone (1)')).toBeTruthy();
    expect(screen.getByText(/You are offline/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(p.onCopy).toHaveBeenCalledWith(row));
    expect(await screen.findByText(/Copied/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(p.onRemove).toHaveBeenCalledWith(3));
  });

  it('makes the week summary', async () => {
    const p = props();
    render(<ReportCard {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /this week's summary/ }));
    await waitFor(() => expect(p.onWeek).toHaveBeenCalled());
  });
});
