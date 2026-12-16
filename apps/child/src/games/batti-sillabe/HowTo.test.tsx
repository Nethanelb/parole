import { loadLanguage } from '@parole/content';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BattiSillabeHowTo } from './HowTo';

afterEach(cleanup);
const pack = loadLanguage('it');

describe('BattiSillabeHowTo (S19b)', () => {
  it('says the word, then each syllable with a clap, then the answer starts the game', async () => {
    const played: string[] = [];
    const onDone = vi.fn();
    const { container } = render(
      <BattiSillabeHowTo
        pack={pack}
        playClip={async (id) => {
          played.push(id);
          return 'played';
        }}
        onDone={onDone}
      />,
    );
    // Too early: the claps aren't all there, so "2" only replays the demo.
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(onDone).not.toHaveBeenCalled();
    await waitFor(() => expect(container.querySelectorAll('.howto-clap.on')).toHaveLength(2), {
      timeout: 4000,
    });
    expect(played).toContain('it/word/mano/normal');
    expect(played).toContain('it/syllable/ma');
    expect(played.at(-1)).toBe('it/syllable/no');
    expect(container.querySelector('.howto-go')?.textContent).toBe('2');
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(onDone).not.toHaveBeenCalled();
    await waitFor(() => expect(container.querySelectorAll('.howto-clap.on')).toHaveLength(2), {
      timeout: 4000,
    });
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(onDone).toHaveBeenCalledOnce();
  });
});
