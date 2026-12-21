/**
 * Home: one section per track with a button per game she can play at her stage (empty tracks
 * are hidden; in test mode every game shows), her star jar (and a sticker to pick when it is
 * full, S22e), her word album, her next step, the weekly Verifica (S22g), a bar per game
 * towards its Sfida, the breathing corner and a link for the parents.
 *
 * S26d: when a Verifica is due, it is the only thing to play (album, calm corner and the
 * parents' link stay); before her first session of the day, only her turn's game shows.
 */
import type { CurriculumPosition } from '@parole/core';
import { useState } from 'preact/hooks';
import { Jar } from '../album/Jar';
import { PrizePick } from '../album/PrizePick';
import { href, navigate } from '../app/router';
import { UpdateBanner } from '../app/UpdateBanner';
import { PreloadBar } from '../audio';
import { GAMES, gamesForTrack, type StagedPack, TRACKS } from '../games/registry';
import type { AnyGame } from '../games/types';
import { t } from '../i18n';

export interface HomeProps {
  stars: number;
  /** A parent is testing: a small badge says nothing is being saved. */
  testMode?: boolean;
  position: CurriculumPosition;
  /** Her class's steps and the units (which games are open). */
  pack: StagedPack;
  updateReady: boolean;
  onUpdate: () => void;
  /** Test seam; defaults to the registry. */
  games?: readonly AnyGame[];
  /** The next stage and its new games, and her bar per game (see `levelProgress.ts`). */
  level?: HomeLevel;
  /** Her star jar: a full one waits for a sticker pick (S22e). */
  prize?: { owed: boolean; owned: readonly string[] };
  /** S22g/S26d: a Verifica is due: a button for it. */
  verificaDue?: boolean;
  /** S26d: …and it is the only thing to play until it is done (home's rules on). */
  verificaOnly?: boolean;
  /** S26d: her first game of the day (the one she played least): the only game shown. */
  turn?: string;
  onPickPrize?: (sticker: string) => void;
  playClip?: (id: string) => unknown;
}

export interface HomeLevel {
  /** Her next step: what a passed Verifica opens. */
  next?: { label: string };
  bars: Record<string, { value: number; ready: boolean }>;
}

/** A bar towards the game's Sfida: no numbers for her, a star when the Sfida is ready. */
function SfidaBar({ value, ready }: { value: number; ready: boolean }) {
  const pct = Math.round(value * 100);
  return (
    <span class="sfida-bar">
      <span
        class="bar"
        role="progressbar"
        aria-label={t('home.bar')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <span class="fill" style={{ width: `${pct}%` }} />
      </span>
      {ready ? <span class="ready">{t('home.sfidaReady')}</span> : null}
    </span>
  );
}

function GameBar({ bar }: { bar: { value: number; ready: boolean } | undefined }) {
  return bar ? <SfidaBar value={bar.value} ready={bar.ready} /> : null;
}

export function Home({
  stars,
  testMode = false,
  position,
  pack,
  updateReady,
  onUpdate,
  games = GAMES,
  level,
  prize,
  onPickPrize,
  playClip,
  verificaDue = false,
  verificaOnly = false,
  turn,
}: HomeProps) {
  const [picking, setPicking] = useState(false);
  const sections = TRACKS.map((track) => ({
    track,
    // Test mode: parents can try every game, whatever her stage (PlayScreen plays it at its own
    // first stage when hers is earlier).
    games: testMode
      ? games.filter((g) => g.track === track)
      : gamesForTrack(track, position, pack, games),
  }))
    .map((s) =>
      verificaOnly && !testMode
        ? { ...s, games: [] }
        : turn && !testMode && games.some((g) => g.id === turn)
          ? { ...s, games: s.games.filter((g) => g.id === turn) }
          : s,
    )
    .filter((s) => s.games.length > 0);
  const turnShown = !verificaOnly && !testMode && sections.length > 0 && !!turn;
  const next = level?.next;

  return (
    <main class="screen">
      {updateReady ? <UpdateBanner onUpdate={onUpdate} /> : null}
      <header class="top">
        <h1>{t('app.title')}</h1>
        <Jar stars={stars} />
      </header>
      {prize?.owed && onPickPrize ? (
        <button type="button" class="big prize-btn" onClick={() => setPicking(true)}>
          <span class="ic pop" aria-hidden="true">
            🎁
          </span>
          <span>{t('prize.open')}</span>
        </button>
      ) : null}
      {picking && prize && onPickPrize ? (
        <PrizePick
          owned={prize.owned}
          playClip={playClip}
          onClose={() => setPicking(false)}
          onPick={(s) => {
            setPicking(false);
            onPickPrize(s);
          }}
        />
      ) : null}
      {testMode ? (
        <p class="test-badge" role="status">
          {t('home.testMode')}
        </p>
      ) : null}
      <PreloadBar />
      {next ? <p class="next-stage">{t('home.next', { label: next.label })}</p> : null}
      {verificaDue ? (
        <button
          type="button"
          class="big verifica-btn"
          data-verifica
          onClick={() => navigate({ name: 'verifica' })}
        >
          <span class="ic" aria-hidden="true">
            🎯
          </span>
          <span>
            {t('home.verifica')}
            {verificaOnly ? <small>{t('home.verificaFirst')}</small> : null}
          </span>
        </button>
      ) : null}
      <button type="button" class="big album-btn" onClick={() => navigate({ name: 'album' })}>
        <span class="ic" aria-hidden="true">
          📒
        </span>
        <span>
          {t('home.album')}
          <small>{t('home.albumSub')}</small>
        </span>
      </button>
      {turnShown ? <p class="turn-note">{t('home.turn')}</p> : null}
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
                  <GameBar bar={level?.bars[g.id]} />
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
