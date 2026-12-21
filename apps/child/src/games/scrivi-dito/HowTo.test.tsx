import { loadLanguage } from '@parole/content';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScriviHowTo } from './HowTo';

afterEach(cleanup);
const pack = loadLanguage('it');

describe('ScriviHowTo (S26)', () => {
  it('says "a … ape", the hand traces A stroke by stroke, then its sound, then ▶️', async () => {
    const played: string[] = [];
    const onDone = vi.fn();
    const { container } = render(
      <ScriviHowTo
        pack={pack}
        playClip={async (id) => {
          played.push(id);
          return 'played';
        }}
        onDone={onDone}
      />,
    );
    expect(screen.getByRole('img', { name: 'Scrivi la lettera A col dito' })).toBeTruthy();
    await waitFor(() => expect(container.querySelector('[data-howto-go]')).not.toBeNull(), {
      timeout: 9000,
    });
    expect(played[0]).toBe('it/letter/a/sound');
    expect(played.at(-1)).toBe('it/letter/a/sound');
    expect(container.querySelector('.p-trace')?.getAttribute('data-done')).toBe('3');
    fireEvent.click(container.querySelector('[data-howto-go]') as Element);
    expect(onDone).toHaveBeenCalledOnce();
  }, 12_000);
});
