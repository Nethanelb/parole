import { loadLanguage } from '@parole/content';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MeetRound, wordMeetCard } from './MeetRound';

afterEach(cleanup);

const word = loadLanguage('it').words.find((w) => w.id === 'mano');

function setup() {
  if (!word) throw new Error('mano is missing from the pack');
  const played: string[] = [];
  const onDone = vi.fn();
  render(
    <MeetRound
      card={wordMeetCard(word)}
      playClip={async (id) => {
        played.push(id);
        return 'played';
      }}
      onDone={onDone}
    />,
  );
  return { played, onDone };
}

describe('MeetRound', () => {
  it('says the word, then plays syllables and the word normal then slow on taps', () => {
    const { played } = setup();
    expect(played).toEqual(['it/word/mano/normal']);
    fireEvent.click(screen.getByRole('button', { name: 'Ascolta ma' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ascolta no' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ascolta mano' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ascolta mano' }));
    expect(played.slice(1)).toEqual([
      'it/syllable/ma',
      'it/syllable/no',
      'it/word/mano/normal',
      'it/word/mano/slow',
    ]);
  });

  it('a new letter says its sound, then its example word ("L … lama"), on show and on tap', async () => {
    const played: string[] = [];
    render(
      <MeetRound
        card={{
          titleKey: 'meet.letterTitle',
          text: 'l',
          label: 'Ascolta il suono della l',
          emoji: '🦙',
          clips: {
            normal: 'it/letter/l/sound',
            slow: 'it/letter/l/sound',
            after: 'it/word/lama/normal',
          },
          parts: [],
        }}
        playClip={async (id) => {
          played.push(id);
          return 'played';
        }}
        onDone={vi.fn()}
      />,
    );
    await vi.waitFor(() => expect(played).toEqual(['it/letter/l/sound', 'it/word/lama/normal']));
    fireEvent.click(screen.getByRole('button', { name: 'Ascolta il suono della l' }));
    await vi.waitFor(() => expect(played).toHaveLength(4));
    expect(played.slice(2)).toEqual(['it/letter/l/sound', 'it/word/lama/normal']);
  });

  it('a consonant says its syllables; a row says its syllable, then its word (S19b)', async () => {
    const played: string[] = [];
    render(
      <MeetRound
        card={{
          titleKey: 'meet.letterTitle',
          text: 'p',
          label: 'Ascolta il suono della p',
          clips: {
            normal: 'it/syllable/pa',
            slow: 'it/syllable/pa',
            sequence: ['it/syllable/pa', 'it/syllable/pe'],
          },
          parts: [
            {
              text: 'pe',
              label: 'pe, pera',
              clipId: 'it/syllable/pe',
              emoji: '🍐',
              word: 'pera',
              thenClipId: 'it/word/pera/normal',
            },
          ],
        }}
        playClip={async (id) => {
          played.push(id);
          return 'played';
        }}
        onDone={vi.fn()}
      />,
    );
    await vi.waitFor(() => expect(played).toEqual(['it/syllable/pa', 'it/syllable/pe']));
    expect(screen.getByText('🍐')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'pe, pera' }));
    await vi.waitFor(() => expect(played).toHaveLength(4));
    expect(played.slice(2)).toEqual(['it/syllable/pe', 'it/word/pera/normal']);
  });

  it('has nothing to get wrong: "Ho capito!" finishes it once', () => {
    const { onDone } = setup();
    const done = screen.getByRole('button', { name: /Ho capito/ });
    fireEvent.click(done);
    fireEvent.click(done);
    expect(onDone).toHaveBeenCalledOnce();
  });
});
