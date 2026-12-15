import { loadLanguage } from '@parole/content';
import type { CurriculumPosition } from '@parole/core';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { demoGame } from '../games/_demo';
import type { AnyGame } from '../games/types';
import { Home } from './Home';

afterEach(cleanup);

const curriculum = loadLanguage('it').curriculum;
const at = (stageId: string): CurriculumPosition => ({ stageId, setBy: 'parent', ts: 0 });
const games: AnyGame[] = [
  demoGame,
  { ...demoGame, id: 'dettato', track: 'parole', minStage: 'doubles', icon: '✏️' },
];

function show(stageId: string) {
  render(
    <Home
      stars={7}
      position={at(stageId)}
      curriculum={curriculum}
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

  it('always has the stars, the breathing corner and the parents link', () => {
    show('vowels');
    expect(screen.getByRole('img', { name: '7 stelle' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Respiriamo insieme/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Per mamma e papà' }).getAttribute('href')).toBe(
      '#/parent',
    );
  });
});
