/**
 * "Incontra la parola": the first round for a preview word. She sees the picture and the word
 * split into syllables, taps to hear them, and moves on with "Ho capito!". Nothing to get wrong.
 */
import type { Word } from '@parole/content';
import { clip } from '@parole/core';
import { ColoredWord, TapButton } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlayClip } from '../games/types';
import { t } from '../i18n';
import { italianVowel } from './lang';

export interface MeetRoundProps {
  word: Word;
  playClip: PlayClip;
  onDone: () => void;
}

export function MeetRound({ word, playClip, onDone }: MeetRoundProps) {
  // Taps on the word alternate: normal, then slow, then normal…
  const slowNext = useRef(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    void playClip(clip.word(word.id));
  }, [word.id, playClip]);

  const hearWord = () => {
    const variant = slowNext.current ? 'slow' : 'normal';
    slowNext.current = !slowNext.current;
    void playClip(clip.word(word.id, variant));
  };

  return (
    <div class="meet">
      <p class="game-question">{t('meet.title')}</p>
      <div class="pic" aria-hidden="true">
        {word.emoji}
      </div>
      <TapButton
        class="meet-word"
        aria-label={t('meet.word', { word: word.text })}
        onClick={hearWord}
      >
        <ColoredWord text={word.text} lang="it" isVowel={italianVowel} />
      </TapButton>
      <div class="meet-syllables">
        {word.syllables.map((syl, i) => (
          <TapButton
            // Syllables never reorder, so the index is a stable key.
            key={i}
            class="meet-syllable"
            aria-label={t('meet.syllable', { syl })}
            onClick={() => void playClip(clip.syllable(syl))}
          >
            <ColoredWord text={syl} lang="it" isVowel={italianVowel} />
          </TapButton>
        ))}
      </div>
      <TapButton
        variant="primary"
        class="wide"
        disabled={done}
        onClick={() => {
          setDone(true);
          onDone();
        }}
      >
        {t('meet.done')} <span aria-hidden="true">⭐</span>
      </TapButton>
    </div>
  );
}
