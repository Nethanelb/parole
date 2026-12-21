import { loadLanguage } from '@parole/content';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DuraDolceLesson } from './Lesson';
import { lessonSteps } from './steps';

const pack = loadLanguage('it');
afterEach(cleanup);

describe('<DuraDolceLesson>', () => {
  it('shows each part as it is said, then ▶️ moves on, and the last ▶️ starts the game', async () => {
    const played: string[] = [];
    const onDone = vi.fn();
    const { container } = render(
      <DuraDolceLesson
        pack={pack}
        // Only the units up to soft C/G: no CHE CHI cards yet.
        taught={new Set(['vowels', 'c-g-hard', 'c-g-soft'])}
        playClip={async (id) => {
          played.push(id);
          return 'played';
        }}
        onDone={onDone}
      />,
    );
    const card = () => container.querySelector('.dd-card');
    expect(card()?.getAttribute('data-start')).toBe('ca');
    // Nothing to go on with before the card has been said.
    expect(screen.queryByRole('button', { name: 'Avanti' })).toBeNull();
    await waitFor(() => expect(played.at(-1)).toBe('it/ui/dura'), { timeout: 4000 });
    expect(played[0]).toBe('it/syllable/ca');
    expect(container.querySelectorAll('.dd-card .waiting')).toHaveLength(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Avanti' }));
    expect(card()?.getAttribute('data-start')).toBe('co');

    const steps = lessonSteps(pack, false);
    for (let i = 1; i < steps.length - 1; i++) {
      fireEvent.click(await screen.findByRole('button', { name: 'Avanti' }, { timeout: 6000 }));
    }
    expect(container.querySelector('[data-summary="g"]')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ora tocca a te' }, { timeout: 6000 }),
    );
    expect(onDone).toHaveBeenCalledOnce();
  }, 60_000);
});
