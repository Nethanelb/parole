/**
 * Home: one section per track with a button per game she can play at her stage (empty tracks
 * are hidden), her stars, her word album, the breathing corner and a small link for the parents.
 */
import type { CurriculumPosition, PackStage } from '@parole/core';
import { Stars } from '@parole/ui';
import { href, navigate } from '../app/router';
import { UpdateBanner } from '../app/UpdateBanner';
import { PreloadBar } from '../audio';
import { GAMES, gamesForTrack, TRACKS } from '../games/registry';
import type { AnyGame } from '../games/types';
import { t } from '../i18n';

export interface HomeProps {
  stars: number;
  /** A parent is testing: a small badge says nothing is being saved. */
  testMode?: boolean;
  position: CurriculumPosition;
  curriculum: readonly PackStage[];
  updateReady: boolean;
  onUpdate: () => void;
  /** Test seam; defaults to the registry. */
  games?: readonly AnyGame[];
}

export function Home({
  stars,
  testMode = false,
  position,
  curriculum,
  updateReady,
  onUpdate,
  games = GAMES,
}: HomeProps) {
  const sections = TRACKS.map((track) => ({
    track,
    games: gamesForTrack(track, position, curriculum, games),
  })).filter((s) => s.games.length > 0);

  return (
    <main class="screen">
      {updateReady ? <UpdateBanner onUpdate={onUpdate} /> : null}
      <header class="top">
        <h1>{t('app.title')}</h1>
        <Stars count={stars} label={t('stars.label', { n: stars })} />
      </header>
      {testMode ? (
        <p class="test-badge" role="status">
          {t('home.testMode')}
        </p>
      ) : null}
      <PreloadBar />
      <button type="button" class="big album-btn" onClick={() => navigate({ name: 'album' })}>
        <span class="ic" aria-hidden="true">
          📒
        </span>
        <span>
          {t('home.album')}
          <small>{t('home.albumSub')}</small>
        </span>
      </button>
      {sections.map(({ track, games: list }) => (
        <section key={track} class="track" aria-labelledby={`track-${track}`}>
          <h2 id={`track-${track}`} class="track-title">
            {t(`track.${track}`)}
          </h2>
          <div class="menu">
            {list.map((g) => (
              <button
                key={g.id}
                type="button"
                class="big"
                onClick={() => navigate({ name: 'play', gameId: g.id })}
              >
                <span class="ic" aria-hidden="true">
                  {g.icon}
                </span>
                <span>
                  {t(g.titleKey)}
                  <small>{t(g.subtitleKey)}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      <button type="button" class="big" onClick={() => navigate({ name: 'calm' })}>
        <span class="ic" aria-hidden="true">
          🌬️
        </span>
        <span>
          {t('home.calm')}
          <small>{t('home.calmSub')}</small>
        </span>
      </button>
      <a class="parents-link" href={href({ name: 'parent' })}>
        {t('home.parents')}
      </a>
    </main>
  );
}
