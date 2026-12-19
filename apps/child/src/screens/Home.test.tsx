import { loadLanguage } from '@parole/content';
import type { CurriculumPosition } from '@parole/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoGame } from '../games/_demo';
import type { AnyGame } from '../games/types';
import { Home, type HomeProps } from './Home';

afterEach(cleanup);

const pack = loadLanguage('it');
const at = (stageId: string): CurriculumPosition => ({ stageId, setBy: 'parent', ts: 0 });
const games: AnyGame[] = [
  demoGame,
  { ...demoGame, id: 'dettato', track: 'parole', minStage: 'doubles', icon: '✏️' },
];

function show(stageId: string, extra: Partial<HomeProps> = {}) {
  render(
    <Home
      stars={7}
      {...extra}
      position={at(stageId)}
      pack={pack}
      updateReady={false}
      onUpdate={() => {}}
      games={games}
    />,
  );
}

describe('Home', () => {
  it('has a big button for her word album', () => {
    show('vowels');
    expect(screen.getByRole('button', { name: /Il mio album/ })).toBeTruthy();
  });

  it('shows a section per track with games, and hides empty tracks', () => {
    show('s-t-n');
    expect(screen.getByRole('heading', { name: 'Ascolto' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Quale figura\?/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Parole', level: 2 })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Frasi' })).toBeNull();
  });

  it('hides games that need a later stage', () => {
    show('vowels');
    expect(screen.queryByRole('heading', { name: 'Ascolto' })).toBeNull();
  });

  it('always has her star jar, the breathing corner and the parents link', () => {
    show('vowels', { stars: 17 });
    expect(screen.getByRole('img', { name: '7 stelle su 10 nel barattolo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Respiriamo insieme/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Per mamma e papà' }).getAttribute('href')).toBe(
      '#/parent',
    );
  });

  it('in test mode shows every game, whatever her stage', () => {
    show('vowels', { testMode: true });
    // Both test games (the second needs the doubles stage) are on the menu.
    expect(screen.getAllByRole('button', { name: /Quale figura\?/ })).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Parole', level: 2 })).toBeTruthy();
  });

  it('shows her next step, and a bar towards the Sfida without numbers', () => {
    show('s-t-n', {
      level: {
        next: { label: 'R, D, F, V, B' },
        bars: { demo: { value: 0.5, ready: false } },
      },
    });
    // S22g: games open one at a time, so no "new games" count with her next step.
    expect(screen.getByText(/Prossima tappa: R, D, F, V, B/).textContent).not.toContain('gioc');
    const bar = screen.getByRole('progressbar', { name: 'Verso la sfida' });
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
    expect(screen.queryByText('⭐ Sfida!')).toBeNull();
  });

  it('shows a star when the Sfida is ready', () => {
    show('s-t-n', { level: { bars: { demo: { value: 1, ready: true } } } });
    expect(screen.getByText('⭐ Sfida!')).toBeTruthy();
  });

  it('a full jar shows 🎁: she picks one of 3 stickers (S22e)', () => {
    const onPickPrize = vi.fn();
    show('vowels', { prize: { owed: true, owned: [] }, onPickPrize });
    fireEvent.click(screen.getByRole('button', { name: /Scegli un adesivo/ }));
    const choices = screen.getAllByRole('button', { name: /^Adesivo / });
    expect(choices).toHaveLength(3);
    fireEvent.click(choices[0] as HTMLElement);
    expect(onPickPrize).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('suggests the Verifica when a week has passed (S22g)', () => {
    show('vowels', { verificaDue: true });
    expect(screen.getByRole('button', { name: /Verifica/ })).toBeTruthy();
    cleanup();
    show('vowels');
    expect(screen.queryByRole('button', { name: /Verifica/ })).toBeNull();
  });

  it('no 🎁 while the jar is filling', () => {
    show('vowels', { prize: { owed: false, owned: ['🦄'] }, onPickPrize: vi.fn() });
    expect(screen.queryByRole('button', { name: /Scegli un adesivo/ })).toBeNull();
  });
});
