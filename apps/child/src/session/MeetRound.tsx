/**
 * "Incontra la parola": the first round for a preview item. She sees the picture and the word
 * split into syllables (or a new letter and an example word), taps to hear them, and moves on
 * with "Ho capito!". Nothing to get wrong.
 */
import type { Word } from '@parole/content';
import { clip } from '@parole/core';
import { ColoredWord, TapButton } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { MeetCard, PlayClip } from '../games/types';
import { t } from '../i18n';
import { italianVowel } from './lang';

/** A word's meet card: the picture, the word and its syllables. */
export function wordMeetCard(word: Word): MeetCard {
  return {
    titleKey: 'meet.title',
    text: word.text,
    label: t('meet.word', { word: word.text }),
    emoji: word.emoji,
    clips: { normal: clip.word(word.id), slow: clip.word(word.id, 'slow') },
    parts: word.syllables.map((syl) => ({
      text: syl,
      label: t('meet.syllable', { syl }),
      clipId: clip.syllable(syl),
    })),
  };
}

/** Pause between a letter's sound and its example word. */
export const AFTER_GAP_MS = 400;

export interface MeetRoundProps {
  card: MeetCard;
  playClip: PlayClip;
  onDone: () => void;
}

export function MeetRound({ card, playClip, onDone }: MeetRoundProps) {
  // Taps on the text alternate: normal, then slow, then normal…
  const slowNext = useRef(false);
  const [done, setDone] = useState(false);

  /** The clip, then `after` (if any) once it has played. */
  const say = async (id: string) => {
    const r = await playClip(id);
    const after = card.clips.after;
    if (!after || r !== 'played') return;
    await new Promise((resolve) => setTimeout(resolve, AFTER_GAP_MS));
    await playClip(after);
  };

  useEffect(() => {
    void say(card.clips.normal);
  }, [card.clips.normal, playClip]);

  const hear = () => {
    const id = slowNext.current ? card.clips.slow : card.clips.normal;
    slowNext.current = !slowNext.current;
    void say(id);
  };

  return (
    <div class="meet">
      <p class="game-question">{t(card.titleKey)}</p>
      {card.emoji ? (
        <div class="pic" aria-hidden="true">
          {card.emoji}
        </div>
      ) : null}
      <TapButton class="meet-word" aria-label={card.label} onClick={hear}>
        <ColoredWord text={card.text} lang="it" isVowel={italianVowel} />
      </TapButton>
      <div class="meet-syllables">
        {card.parts.map((part, i) => (
          <TapButton
            // Parts never reorder, so the index is a stable key.
            key={i}
            class="meet-syllable"
            aria-label={part.label}
            onClick={() => void playClip(part.clipId)}
          >
            <ColoredWord text={part.text} lang="it" isVowel={italianVowel} />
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
