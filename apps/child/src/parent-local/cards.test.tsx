import { loadLanguage } from '@parole/content';
import { emptyProgress } from '@parole/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NotebookWord } from '../data';
import { GAMES } from '../games/registry';
import { levelInfo, sameStep } from '../screens/levelProgress';
import { DoseCard } from './DoseCard';
import { FrontierCard, type FrontierCardProps } from './FrontierCard';
import { LearningCard } from './LearningCard';
import { LettersCard } from './LettersCard';
import { MixCard } from './MixCard';
import { MIX_PRESETS } from './mix';
import { NextLevelCard } from './NextLevelCard';
import { NotebookCard } from './NotebookCard';
import { TestingCard } from './TestingCard';
import { TipsCard } from './TipsCard';
import { UnitsCard } from './UnitsCard';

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

  it('TestingCard toggles test mode, asks what to clear, then clears after a second tap', async () => {
    const onTestMode = vi.fn();
    const onClear = vi.fn(async () => 3);
    render(
      <TestingCard
        testMode={false}
        counts={{ hour: 0, today: 3, all: 12 }}
        lastClear={undefined}
        onTestMode={onTestMode}
        onClear={onClear}
        onUndo={async () => 0}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Test mode: off' }));
    expect(onTestMode).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: 'Clear practice history…' }));
    expect(
      (screen.getByRole('button', { name: 'Last hour (answers: 0)' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Everything (answers: 12)' }));
    expect(screen.getByText(/Delete all 12 stored answers/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClear).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Clear practice history…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Today (answers: 3)' }));
    expect(screen.getByText(/Delete these 3 answers\? .*You can undo this/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete them' }));
    await vi.waitFor(() => expect(screen.getByText('Answers cleared: 3.')).toBeTruthy());
    expect(onClear).toHaveBeenCalledExactlyOnceWith('today');
  });

  it('TestingCard offers to undo the last clear', async () => {
    const onUndo = vi.fn(async () => 5);
    render(
      <TestingCard
        testMode={false}
        counts={{ hour: 0, today: 0, all: 0 }}
        lastClear={{ ts: Date.UTC(2026, 11, 17, 9), count: 5 }}
        onTestMode={() => {}}
        onClear={async () => 0}
        onUndo={onUndo}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Undo the last clear \(answers: 5,/ }));
    await vi.waitFor(() => expect(screen.getByText('Answers put back: 5.')).toBeTruthy());
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('TestingCard has nothing to clear without answers', () => {
    render(
      <TestingCard
        testMode
        counts={{ hour: 0, today: 0, all: 0 }}
        lastClear={undefined}
        onTestMode={() => {}}
        onClear={async () => 0}
        onUndo={async () => 0}
      />,
    );
    expect(screen.getByRole('button', { name: /Test mode: on/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(
      (screen.getByRole('button', { name: 'Clear practice history…' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.queryByRole('button', { name: /Undo/ })).toBeNull();
  });

  it("UnitsCard ticks a unit with what it needs, and marks this week's", () => {
    const { units } = loadLanguage('it');
    const onChange = vi.fn();
    render(
      <UnitsCard
        units={units}
        school={{ taught: ['vowels'], newest: ['vowels'] }}
        onChange={onChange}
        saved={false}
        classLabel="Vocali"
        nextLabels={['M', 'P', 'L']}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Vocali: A E I O U' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /CHE CHI, GHE GHI/ }));
    const ticked = onChange.mock.lastCall?.[0];
    // Hard C/G and the 11 simple consonants come first, so they are ticked with it.
    expect(ticked.taught).toEqual(
      expect.arrayContaining(['m', 'p', 'l', 's', 't', 'n', 'r', 'd', 'f', 'v', 'b', 'c-g-hard']),
    );
    expect(ticked.taught).not.toContain('z');
    expect(screen.getByText(/Also ticked, because it comes first/).textContent).toMatch(
      /C e G dure/,
    );
    expect(screen.getByRole('button', { name: 'This week: Vocali: A E I O U' })).toBeDefined();
    expect(screen.getByText('M · P · L')).toBeDefined();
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

  it('sounds she mixes up and letters she flips, apart, in plain words (S23)', () => {
    render(
      <LearningCard
        letters={[]}
        weeks={[]}
        focus={[]}
        mixups={[
          { pair: 'B/P', kind: 'voicing', days: 3, swaps: 4, lastTs: 0 },
          { pair: 'B/D', kind: 'mirror', days: 2, swaps: 2, lastTs: 0 },
        ]}
      />,
    );
    const text = screen.getByTestId('mixups').textContent ?? '';
    expect(text).toContain('Sounds she mixes up: B and P (on 3 days)');
    expect(text).toContain('Letters she flips: b and d (on 2 days)');
    expect(screen.getByText(/not a diagnosis/)).toBeTruthy();
  });

  it('fluency: getting quicker, steady and still taking time, in plain words (S24)', () => {
    const row = { recentMs: 1500, earlierMs: 3000, slow: false } as const;
    render(
      <LearningCard
        letters={[]}
        weeks={[]}
        focus={[]}
        fluency={[
          { ...row, label: 'M', kind: 'letter', trend: 'quicker' },
          { ...row, label: 'L', kind: 'letter', trend: 'steady' },
          { ...row, label: 'ma', kind: 'syllable', trend: 'quicker', slow: true },
        ]}
      />,
    );
    const text = screen.getByTestId('fluency').textContent ?? '';
    expect(text).toContain('Getting quicker: M, ma');
    expect(text).toContain('Steady: L');
    expect(text).toContain('Right, still taking time: ma');
    expect(text).not.toContain('A bit slower');
  });

  it('says what will show before there is data', () => {
    render(<LearningCard letters={[]} weeks={[]} focus={[]} />);
    expect(screen.getByTestId('mixups').textContent).toContain('none so far');
    expect(screen.getByText(/once she has played the letter games/)).toBeTruthy();
    expect(screen.getByText(/after her first session/)).toBeTruthy();
    expect(screen.getByTestId('fluency').textContent).toContain('in two different weeks');
  });

  it('NextLevelCard shows the count towards the Sfida, the level and the next game to open', () => {
    const pack = loadLanguage('it');
    const info = levelInfo(
      pack,
      emptyProgress(),
      sameStep({ stageId: 'vowels', setBy: 'parent', ts: 0 }),
      {},
    );
    const suono = GAMES.find((g) => g.id === 'suono-lettera');
    const prima = GAMES.find((g) => g.id === 'prima-vocale');
    const dettato = GAMES.find((g) => g.id === 'dettato');
    render(
      <NextLevelCard
        info={info}
        stepLabel={() => 'Vocali: A E I O U'}
        opening={{
          next: prima,
          newest: suono,
          good: 1,
          needed: 2,
          waiting: dettato ? [dettato] : [],
        }}
      />,
    );
    expect(
      screen.getAllByText(
        /0 of 5 good sessions, 0 of 5 secure \(needs 4\)\. 5 more good sessions to go\./,
      ).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('M, P, L')).toBeTruthy();
    expect(screen.getAllByText(/level 1/).length).toBeGreaterThan(0);
    const opening = screen.getByTestId('next-opening').textContent;
    expect(opening).toContain('La prima vocale, after 1 more good sessions of Il suono');
    expect(opening).toContain('Waiting for her letters (a Verifica opens them): Dettato magico');
  });

  describe('FrontierCard (S22)', () => {
    const base: FrontierCardProps = {
      plan: { mode: 'grow', previewUnits: ['s', 't'], pace: 'normal', reasons: [] },
      taught: ['vowels', 'm'],
      assumed: [],
      hers: ['vowels'],
      gap: ['m'],
      unmeasured: [],
      unitLabel: (id) => id.toUpperCase(),
      stale: false,
      wideGapNote: false,
    };

    it('shows both frontiers, the gap and the plan in plain words', () => {
      render(<FrontierCard {...base} />);
      expect(screen.getByText('Done in class:').parentElement?.textContent).toContain('VOWELS, M');
      expect(
        screen.getByText('Done in class, not solid for her yet:').parentElement?.textContent,
      ).toContain('M');
      expect(screen.getByTestId('frontier-plan').textContent).toBe(
        'Plan: the usual mix, with a first look at S, T.',
      );
      expect(screen.getByTestId('frontier-pace').textContent).toContain('up to 2 new items');
      expect(screen.queryByTestId('frontier-stale')).toBeNull();
      expect(screen.queryByTestId('frontier-wide')).toBeNull();
    });

    it('consolidating, slowed, stale and a wide gap: says why, neutrally', () => {
      render(
        <FrontierCard
          {...base}
          plan={{
            mode: 'consolidate',
            focus: 'r',
            previewUnits: [],
            pace: 'slow',
            reasons: ['low-accuracy', 'new-items-missed'],
          }}
          assumed={['l']}
          stale="old"
          wideGapNote
        />,
      );
      expect(screen.getByTestId('frontier-plan').textContent).toContain(
        'consolidating R before anything new',
      );
      expect(screen.getByTestId('frontier-pace').textContent).toContain(
        "her last 2 sessions were hard for her; new items didn't stay to the next session",
      );
      expect(screen.getByTestId('frontier-stale').textContent).toContain('Which letter');
      expect(screen.getByTestId('frontier-wide').textContent).toContain('ask her teacher');
      expect(screen.getByText(/Assumed done in class/).parentElement?.textContent).toContain('L');
    });
  });
});

describe('DoseCard (S24)', () => {
  const day = (d: number, minutes: number) => ({ day: 20_825 + d, minutes });

  it('says how many days of the aim she played, minutes a day, and last week', () => {
    render(
      <DoseCard
        dose={{
          daysThisWeek: 4,
          daysLastWeek: 3,
          minutesPerDay: 12,
          week: [day(0, 10), day(1, 0), day(2, 14), day(3, 12), day(4, 12)],
        }}
      />,
    );
    const text = screen.getByTestId('dose').textContent ?? '';
    expect(text).toContain('4 of 5 days this week');
    expect(text).toContain('About 12 min on the days she played');
    expect(text).toContain('Last week: 3 days');
    const days = screen.getByRole('list', { name: 'Minutes played each day this week' });
    expect(days.querySelectorAll('li')).toHaveLength(5);
    expect(days.textContent).toContain('—');
    expect(screen.getByText(/A day off is fine/)).toBeTruthy();
  });

  it('a gentle line with no practice yet, and no "6 of 5"', () => {
    const { unmount } = render(
      <DoseCard dose={{ daysThisWeek: 0, daysLastWeek: 5, minutesPerDay: undefined, week: [] }} />,
    );
    expect(screen.getByTestId('dose').textContent).toContain('No practice yet this week.');
    unmount();
    render(<DoseCard dose={{ daysThisWeek: 6, daysLastWeek: 5, minutesPerDay: 9, week: [] }} />);
    expect(screen.getByTestId('dose').textContent).toContain('6 days this week');
  });
});
