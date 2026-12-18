/**
 * "Incontra la parola": the first round for a preview item. She sees the picture and the word
 * split into syllables (or a new letter and an example word), taps to hear them, and moves on
 * with "Ho capito!". Nothing to get wrong.
 */
import type { Word } from '@parole/content';
import { clip } from '@parole/core';
import { ColoredWord, TapButton } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { picture } from '../games/picture';
import { pictureOf } from '../games/shared';
import type { MeetCard, PlayClip } from '../games/types';
import { t } from '../i18n';
import { italianVowel } from './lang';

/** A word's meet card: the picture, the word and its syllables. */
export function wordMeetCard(word: Word): MeetCard {
  return {
    titleKey: 'meet.title',
    text: word.text,
    label: t('meet.word', { word: word.text }),
    emoji: pictureOf(word),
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

  /** Clips one after the other, `AFTER_GAP_MS` apart; stops if one doesn't play. */
  const sayAll = async (ids: readonly (string | undefined)[]) => {
    for (const [i, id] of ids.entries()) {
      if (!id) continue;
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, AFTER_GAP_MS));
      if ((await playClip(id)) !== 'played') return;
    }
  };
  /** The clip (or the letter's syllables), then `after` (if any). */
  const say = (id: string) => sayAll([...(card.clips.sequence ?? [id]), card.clips.after]);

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
          {picture(card.emoji)}
        </div>
      ) : null}
      <TapButton class="meet-word" aria-label={card.label} onClick={hear}>
        <ColoredWord text={card.text} lang="it" isVowel={italianVowel} />
      </TapButton>
      <div class={`meet-syllables${card.parts.some((p) => p.word) ? ' meet-rows' : ''}`}>
        {card.parts.map((part, i) => (
          <TapButton
            // Parts never reorder, so the index is a stable key.
            key={i}
            class="meet-syllable"
            aria-label={part.label}
            onClick={() => void sayAll([part.clipId, part.thenClipId])}
          >
            <ColoredWord text={part.text} lang="it" isVowel={italianVowel} />
            {part.emoji ? (
              <span class="meet-row-pic" aria-hidden="true">
                {picture(part.emoji)}
              </span>
            ) : null}
            {part.word ? (
              <span class="meet-row-word">
                <ColoredWord text={part.word} lang="it" isVowel={italianVowel} />
              </span>
            ) : null}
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
