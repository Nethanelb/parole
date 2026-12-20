import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReportCard, type ReportCardProps } from './ReportCard';

afterEach(cleanup);

function props(over: Partial<ReportCardProps> = {}): ReportCardProps {
  return {
    rounds: [{ id: '7', label: '10:42 · Che lettera? · pane ✗' }],
    reports: [],
    online: true,
    serverReady: true,
    onSave: vi.fn(async () => {}),
    onWeek: vi.fn(async () => {}),
    onSendNow: vi.fn(async () => ({ status: 'sent' as const, sent: 1 })),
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
    expect(await screen.findByText(/Saved\. It goes to your inbox/)).toBeTruthy();
  });

  it('lists saved reports; Send now waits for a connection, Copy and Delete do not', async () => {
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
    expect(screen.getByText(/waiting to send/)).toBeTruthy();
    const send = screen.getByRole('button', { name: 'Send now' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(p.onCopy).toHaveBeenCalledWith(row));
    expect(await screen.findByText(/Copied/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(p.onRemove).toHaveBeenCalledWith(3));
  });

  it('says which reports arrived, and Send now sends the rest', async () => {
    const sent = { id: 1, ts: 1, kind: 'week' as const, text: 't', summary: 'Week', uploadedTs: 2 };
    const p = props({ reports: [sent] });
    const { rerender } = render(<ReportCard {...p} />);
    expect(screen.getByText(/sent .* ✓/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send now' })).toBeNull();
    const waiting = { ...sent, id: 2, uploadedTs: undefined };
    rerender(<ReportCard {...p} reports={[waiting, sent]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Send now' }));
    await waitFor(() => expect(p.onSendNow).toHaveBeenCalled());
    expect(await screen.findByText('Sent: 1.')).toBeTruthy();
  });

  it('before the inbox exists, Copy is the way out', () => {
    const row = { id: 3, ts: 1, kind: 'problem' as const, text: 't', summary: 'x', sentTs: 5 };
    render(<ReportCard {...props({ serverReady: false, reports: [row] })} />);
    expect(screen.getByText(/copied/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send now' })).toBeNull();
  });

  it('makes the week summary', async () => {
    const p = props();
    render(<ReportCard {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /this week's summary/ }));
    await waitFor(() => expect(p.onWeek).toHaveBeenCalled());
  });
});
