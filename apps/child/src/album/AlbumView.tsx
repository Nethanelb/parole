/** The sticker grid: tap a sticker to hear the word. No scores, no mistakes. */
import { ColoredWord, TapButton } from '@parole/ui';
import { picture } from '../games/picture';
import { pictureOf } from '../games/shared';
import { t } from '../i18n';
import { italianVowel } from '../session/lang';
import type { Sticker } from './stickers';

export interface AlbumViewProps {
  stickers: readonly Sticker[];
  /** Stickers she picked from full star jars (S22e). */
  prizes?: readonly string[];
  onPlay: (wordId: string) => void;
  onHome: () => void;
}

export function AlbumView({ stickers, prizes = [], onPlay, onHome }: AlbumViewProps) {
  return (
    <main class="screen album">
      <header class="top">
        <h1>{t('album.title')}</h1>
      </header>
      {prizes.length > 0 ? (
        <section class="prizes" aria-labelledby="prizes-title">
          <h2 id="prizes-title">{t('album.prizes')}</h2>
          <ul class="prize-row">
            {prizes.map((p, i) => (
              // The same sticker can be picked twice, so the position is part of the key.
              <li key={`${i}-${p}`} aria-label={t('prize.choice', { sticker: p })}>
                <span aria-hidden="true">{p}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {stickers.length === 0 ? (
        <p>{t('album.empty')}</p>
      ) : (
        <ul class="stickers">
          {stickers.map(({ word, state, isNew }) => (
            <li key={word.id}>
              <button
                type="button"
                class={`sticker sticker-${state}`}
                data-state={state}
                onClick={() => onPlay(word.id)}
              >
                {isNew ? <span class="sticker-new">{t('album.new')}</span> : null}
                <span class="sticker-emoji" aria-hidden="true">
                  {picture(pictureOf(word)) || '🔤'}
                </span>
                <ColoredWord text={word.text} lang="it" isVowel={italianVowel} />
                {state === 'mastered' ? <span class="p-sr">{t('album.mastered')}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      <TapButton onClick={onHome}>
        <span aria-hidden="true">🏠</span>
        {t('nav.home')}
      </TapButton>
    </main>
  );
}
