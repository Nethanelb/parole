import { loadLanguage } from '@parole/content';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NotebookWord } from '../data';
import { LettersCard } from './LettersCard';
import { MixCard } from './MixCard';
import { MIX_PRESETS } from './mix';
import { NotebookCard } from './NotebookCard';
import { StageCard } from './StageCard';
import { TestingCard } from './TestingCard';
import { TipsCard } from './TipsCard';

afterEach(cleanup);
const curriculum = loadLanguage('it').curriculum;

describe('parent cards', () => {
  it('LettersCard switches between capitals and lower case', () => {
    const onChange = vi.fn();
    render(<LettersCard letterCase="upper" onChange={onChange} saved={false} />);
    expect(screen.getByRole('button', { name: 'CAPITALS' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'lower case' }));
    expect(onChange).toHaveBeenCalledWith('lower');
  });

  it('TestingCard toggles test mode and clears only after a second tap', async () => {
    const onTestMode = vi.fn();
    const onClear = vi.fn(async () => {});
    render(
      <TestingCard testMode={false} attempts={12} onTestMode={onTestMode} onClear={onClear} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Test mode: off' }));
    expect(onTestMode).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: 'Clear practice history…' }));
    expect(onClear).not.toHaveBeenCalled();
    expect(screen.getByText(/Delete all 12 stored answers/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear practice history…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete them' }));
    await vi.waitFor(() => expect(screen.getByText('Practice history cleared.')).toBeTruthy());
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('TestingCard has nothing to clear without answers', () => {
    render(<TestingCard testMode attempts={0} onTestMode={() => {}} onClear={async () => {}} />);
    expect(screen.getByRole('button', { name: /Test mode: on/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(
      (screen.getByRole('button', { name: 'Clear practice history…' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it('StageCard lists every stage and reports the choice', () => {
    const onChange = vi.fn();
    render(
      <StageCard curriculum={curriculum} stageId="vowels" onChange={onChange} saved={false} />,
    );
    const select = screen.getByLabelText('What is her class learning now?') as HTMLSelectElement;
    expect(select.options).toHaveLength(curriculum.length);
    fireEvent.change(select, { target: { value: 's-t-n' } });
    expect(onChange).toHaveBeenCalledWith('s-t-n');
  });

  it('MixCard keeps the sliders at 100% and applies presets', () => {
    const onChange = vi.fn();
    render(<MixCard mix={{ ...MIX_PRESETS.bilanciato }} onChange={onChange} />);
    fireEvent.input(screen.getByLabelText(/^Preview/), { target: { value: '40' } });
    expect(onChange).toHaveBeenLastCalledWith({ current: 38, review: 22, preview: 40 });
    fireEvent.click(screen.getByRole('button', { name: /Avanti!/ }));
    expect(onChange).toHaveBeenLastCalledWith(MIX_PRESETS.avanti);
    expect(screen.getByRole('button', { name: /Bilanciato/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('NotebookCard suggests syllables and saves a hard word', async () => {
    const onAdd = vi.fn(async (_word: NotebookWord) => {});
    render(
      <NotebookCard words={[]} curriculum={curriculum} onAdd={onAdd} onRemove={async () => {}} />,
    );
    fireEvent.input(screen.getByLabelText('Word'), { target: { value: 'palla' } });
    expect((screen.getByLabelText(/Syllables/) as HTMLInputElement).value).toBe('pal-la');
    fireEvent.click(screen.getByLabelText('⚽'));
    fireEvent.input(screen.getByLabelText(/She wrote/), { target: { value: 'pala' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to her practice' }));
    await vi.waitFor(() => expect(onAdd).toHaveBeenCalled());
    expect(onAdd.mock.calls[0]?.[0]).toMatchObject({
      id: 'palla',
      syllables: ['pal', 'la'],
      emoji: '⚽',
      wrote: 'pala',
      source: 'notebook',
    });
  });

  it('TipsCard keeps the "not medical advice" note', () => {
    render(<TipsCard />);
    expect(screen.getByText(/not medical advice/)).toBeTruthy();
    expect(screen.getByText('When homework turns into tears')).toBeTruthy();
  });
});
