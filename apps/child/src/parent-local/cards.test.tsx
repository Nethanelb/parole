import { loadLanguage } from '@parole/content';
import { emptyProgress } from '@parole/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NotebookWord } from '../data';
import { levelInfo } from '../screens/levelProgress';
import { LearningCard } from './LearningCard';
import { LettersCard } from './LettersCard';
import { MixCard } from './MixCard';
import { MIX_PRESETS } from './mix';
import { NextLevelCard } from './NextLevelCard';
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

describe('LearningCard (S18c)', () => {
  it('shows the focus, the letter table and the history in plain words', () => {
    render(
      <LearningCard
        letters={[
          {
            letter: 'n',
            answers: 10,
            recentPct: 60,
            earlierPct: 20,
            avgTries: 1.4,
            typicalMs: 2000,
            trend: 'faster',
            status: 'needs',
          },
        ]}
        weeks={[{ week: '2027-W01', answers: 12, pct: 75, avgTries: 1.2, typicalMs: 1800 }]}
        focus={['N', 'mano']}
        topPair="M/N"
      />,
    );
    expect(screen.getByTestId('focus').textContent).toContain('N, mano, the pair M/N');
    expect(screen.getByText('Needs practice:')).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'N' })).toBeTruthy();
    expect(screen.getByText(/before: 20%/)).toBeTruthy();
    expect(screen.getByText('2027-W01')).toBeTruthy();
  });

  it('says what will show before there is data', () => {
    render(<LearningCard letters={[]} weeks={[]} focus={[]} />);
    expect(screen.getByText(/once she has played the letter games/)).toBeTruthy();
    expect(screen.getByText(/after her first session/)).toBeTruthy();
  });

  it('NextLevelCard shows the count towards the Sfida and the games the next stage opens', () => {
    const pack = loadLanguage('it');
    const info = levelInfo(
      pack,
      emptyProgress(),
      { stageId: 'vowels', setBy: 'parent', ts: 0 },
      {},
    );
    render(<NextLevelCard info={info} stageLabel="Vocali: A E I O U" />);
    expect(screen.getByText(/0 of 5 mastered \(Sfida at 4\)\. 4 more to go\./)).toBeTruthy();
    expect(screen.getByText('M, P, L')).toBeTruthy();
    expect(screen.getByTestId('next-games').textContent).toContain('Il robot parla');
  });
});
