/**
 * How Batti le sillabe works, shown the first time she opens it (S19b: a child playing it for
 * the first time didn't know what was asked). Nothing to read: the word is said, then each
 * syllable with a clap appearing, then the number of claps glows and she taps it.
 */
import type { Word } from '@parole/content';
import { clip } from '@parole/core';
import { ColoredWord, Option, TapButton } from '@parole/ui';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { pictureOf } from '../shared';
import type { HowToProps } from '../types';
import { MAX_SYLLABLES } from './round';

/** The demo word: two syllables, a picture she knows. */
export const DEMO_WORD = 'mano';
/** Pause between the syllables of the demo, so each clap has its moment. */
export const DEMO_GAP_MS = 500;

export function demoWord(words: readonly Word[]): Word | undefined {
  return (
    words.find((w) => w.id === DEMO_WORD) ??
    words.find((w) => w.syllables.length === 2 && pictureOf(w) !== '')
  );
}

export function BattiSillabeHowTo({ pack, playClip, onDone }: HowToProps) {
  const word = demoWord(pack.words);
  // How many claps are shown so far; the answer glows once all are there.
  const [claps, setClaps] = useState(0);
  const run = useRef(0);

  const demo = async () => {
    if (!word) return;
    const mine = ++run.current;
    setClaps(0);
    await playClip(clip.word(word.id));
    for (const [i, syl] of word.syllables.entries()) {
      await new Promise((r) => setTimeout(r, DEMO_GAP_MS));
      if (run.current !== mine) return;
      setClaps(i + 1);
      await playClip(clip.syllable(syl));
    }
  };

  useEffect(() => {
    void demo();
    return () => {
      run.current += 1;
    };
  }, []);

  if (!word) {
    onDone();
    return null;
  }
  const n = word.syllables.length;
  const ready = claps >= n;
  return (
    <div class="howto game-batti-sillabe">
      <p class="game-question">
        <span aria-hidden="true">👀 </span>
        {t('howto.title')}
      </p>
      <div class="pic" role="img" aria-label={word.text}>
        {picture(pictureOf(word))}
      </div>
      <p class="claps howto-claps" role="img" aria-label={t('games.batti-sillabe.claps', { n })}>
        {word.syllables.map((s, i) => (
          <span key={`${i}-${s}`} class={`howto-clap${i < claps ? ' on' : ''}`}>
            <span aria-hidden="true">👏</span>
            <ColoredWord text={s} lang="it" isVowel={italianVowel} />
          </span>
        ))}
      </p>
      <div class="game-options">
        {Array.from({ length: MAX_SYLLABLES }, (_, i) => String(i + 1)).map((c) => (
          <span
            key={c}
            class={`letter-option${ready && c === String(n) ? ' howto-go' : ''}`}
            data-howto-go={ready && c === String(n) ? true : undefined}
          >
            <Option
              word={c}
              label={c}
              // The glowing number starts the game; any other tap shows the claps again.
              onSelect={() => (ready && c === String(n) ? onDone() : void demo())}
            />
          </span>
        ))}
      </div>
      <TapButton class="icon-btn" aria-label={t('howto.again')} onClick={() => void demo()}>
        <span aria-hidden="true">🔁</span>
      </TapButton>
    </div>
  );
}
