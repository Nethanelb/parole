/** Loads her album: pack words she has met, with "Nuovo!" for the ones new since her last visit. */
import { clip } from '@parole/core';
import { useEffect, useState } from 'preact/hooks';
import { navigate } from '../app/router';
import { player } from '../audio';
import { getActivePack, progressRepo, settingsRepo } from '../data';
import { t } from '../i18n';
import { AlbumView } from './AlbumView';
import { albumStickers, type Sticker } from './stickers';

async function loadStickers(): Promise<Sticker[]> {
  const [pack, progress, seenBefore] = await Promise.all([
    getActivePack(),
    progressRepo.get(),
    settingsRepo.get('album'),
  ]);
  const stickers = albumStickers(progress, pack.words, seenBefore);
  // Next visit, only stickers collected after this one are new.
  await settingsRepo.set(
    'album',
    stickers.map((s) => s.word.id),
  );
  return stickers;
}

export function Album() {
  const [stickers, setStickers] = useState<Sticker[] | undefined>();
  useEffect(() => {
    let live = true;
    loadStickers()
      .then((s) => live && setStickers(s))
      .catch((error: unknown) => {
        console.warn('[parole] could not load the album', error);
        if (live) setStickers([]);
      });
    return () => {
      live = false;
    };
  }, []);

  if (!stickers) {
    return (
      <main class="screen">
        <p>{t('session.loading')}</p>
      </main>
    );
  }
  return (
    <AlbumView
      stickers={stickers}
      // A missing clip is fine: the word is already on the sticker.
      onPlay={(id) => void player.play(clip.word(id))}
      onHome={() => navigate({ name: 'home' })}
    />
  );
}
