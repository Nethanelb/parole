import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildRound } from './round';
import { BattiSillabeView } from './View';

afterEach(cleanup);

const pack = loadLanguage('it');
const mano = pack.words.find((w) => w.id === 'mano') as Word;

describe('BattiSillabeView (S24: letters after the win)', () => {
  it('writes nothing in the round, then each syllable over its clap once she has it', () => {
    const round = buildRound(mano, { pack, rng: createRng(1) });
    const onAnswer = vi.fn((id: string) =>
      id === '2' ? ('correct' as const) : ('retry' as const),
    );
    const { container } = render(
      <BattiSillabeView round={round} onAnswer={onAnswer} playClip={async () => 'played'} />,
    );
    // Before: no written syllable (it would give the count away).
    expect(container.querySelector('.clap-syllable')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(container.querySelector('.clap-syllable')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    const claps = screen.getByRole('img', { name: '2 battiti di mani' });
    const syllables = [...claps.querySelectorAll('.clap-syllable .p-sr')].map((s) => s.textContent);
    expect(syllables).toEqual(['ma', 'no']);
    expect(claps.querySelectorAll('.clap')).toHaveLength(2);
  });
});
