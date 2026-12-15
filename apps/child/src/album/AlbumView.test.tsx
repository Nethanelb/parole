import type { Word } from '@parole/content';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AlbumView } from './AlbumView';
import type { Sticker } from './stickers';

afterEach(cleanup);

const word = (id: string, emoji = '🙂'): Word => ({
  id,
  text: id,
  syllables: [id],
  emoji,
  tags: [],
  stage: null,
  source: 'base',
  reviewed: true,
});

describe('AlbumView', () => {
  it('shows a sticker per word with its state, a Nuovo! badge, and plays on tap', () => {
    const onPlay = vi.fn();
    const stickers: Sticker[] = [
      { word: word('mano'), state: 'mastered', isNew: false },
      { word: word('pipa', ''), state: 'met', isNew: true },
    ];
    const { container } = render(
      <AlbumView stickers={stickers} onPlay={onPlay} onHome={() => {}} />,
    );
    const buttons = container.querySelectorAll<HTMLButtonElement>('.sticker');
    expect([...buttons].map((b) => b.dataset.state)).toEqual(['mastered', 'met']);
    expect(screen.getAllByText('Nuovo!')).toHaveLength(1);
    expect(screen.getByText("Figurina d'oro")).toBeTruthy();
    expect(buttons[1]?.textContent).toContain('🔤');
    fireEvent.click(buttons[1] as HTMLButtonElement);
    expect(onPlay).toHaveBeenCalledWith('pipa');
  });

  it('never shows a score or a percentage', () => {
    const { container } = render(
      <AlbumView
        stickers={[{ word: word('mano'), state: 'learning', isNew: false }]}
        onPlay={() => {}}
        onHome={() => {}}
      />,
    );
    expect(container.textContent).not.toMatch(/%|\d+\s*\/\s*\d+/);
  });

  it('has a kind empty state', () => {
    render(<AlbumView stickers={[]} onPlay={() => {}} onHome={() => {}} />);
    expect(screen.getByText(/Il tuo album ti aspetta/)).toBeTruthy();
  });
});
