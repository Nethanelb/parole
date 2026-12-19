/**
 * Next level (S22d, S22g): per game, its level, its good sessions and secure items against what
 * its Sfida needs, whether it is paused, and which game opens next (one at a time). The real numbers, for
 * the parents (her home screen shows the same bars without numbers, never moving backwards).
 */
import { goodSessions, OPEN_AFTER_GOOD, type PlayedSession, restEasier } from '@parole/core';
import { OPENING_ORDER } from '../games/registry';
import type { AnyGame } from '../games/types';
import { t, tp } from '../i18n';
import type { GameLevel, LevelInfo } from '../screens/levelProgress';
import type { Availability } from '../session/availability';

/** A game resting after she kept guessing (S22f): "not ready yet", with the date. */
export interface RestRow {
  game: AnyGame;
  at: number;
  /** Closed today; else it plays one level easier until a session that isn't weak. */
  today: boolean;
}

/** S22g: the next game to open (one at a time) and the games waiting for her letters. */
export interface OpeningRow {
  next?: AnyGame;
  /** The newest open game, and its good sessions so far (the next opens at `needed`). */
  newest?: AnyGame;
  good: number;
  needed: number;
  /** Reading games not ready at her step (a Verifica opens their letters). */
  waiting: AnyGame[];
}

export function restRows(
  games: readonly AnyGame[],
  avail: Availability,
  sessions: readonly PlayedSession[],
): RestRow[] {
  return games.flatMap((game) => {
    const at = avail.rested[game.id];
    if (at === undefined) return [];
    const today = avail.resting.has(game.id);
    return today || restEasier(sessions, game.id, at) ? [{ game, at, today }] : [];
  });
}

export function openingRow(
  games: readonly AnyGame[],
  avail: Pick<Availability, 'opened'>,
  sessions: readonly PlayedSession[],
  ready: (game: AnyGame) => boolean,
): OpeningRow {
  const find = (id: string | undefined) => games.find((g) => g.id === id);
  const closed = OPENING_ORDER.map(find).filter(
    (g): g is AnyGame => g !== undefined && !avail.opened.includes(g.id),
  );
  const newest = find(avail.opened.at(-1));
  return {
    next: closed.find(ready),
    newest,
    good: newest ? goodSessions(sessions, newest.id) : 0,
    needed: OPEN_AFTER_GOOD,
    waiting: closed.filter((g) => !ready(g)),
  };
}

const day = (ts: number) =>
  new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export interface NextLevelCardProps {
  info: LevelInfo;
  /** A step's label (`info.stageId` is the furthest step any game has reached). */
  stepLabel: (stageId: string) => string;
  rests?: readonly RestRow[];
  opening?: OpeningRow;
}

function status({ step, waiting }: GameLevel): string {
  if (step.paused) return tp('next.paused');
  if (step.ready) return waiting ? tp('next.waiting') : tp('next.ready');
  if (!step.sessionsOk) return tp('next.toGo', { n: step.needed - step.good });
  return tp('next.secureToGo', { n: Math.max(0, step.secureNeeded - step.secure) });
}

export function NextLevelCard({ info, stepLabel, rests = [], opening }: NextLevelCardProps) {
  const { next } = info;
  return (
    <section class="card" aria-labelledby="p-next">
      <h2 id="p-next">{tp('next.title')}</h2>
      <p>
        <b>{tp('next.now')}</b> <span lang="it">{stepLabel(info.stageId)}</span>
        <br />
        <b>{tp('next.next')}</b> {next ? <span lang="it">{next.label}</span> : tp('next.last')}
      </p>
      {opening ? (
        <p data-testid="next-opening">
          {opening.next
            ? opening.newest && opening.good < opening.needed
              ? tp('next.opening', {
                  game: t(opening.next.titleKey),
                  n: opening.needed - opening.good,
                  newest: t(opening.newest.titleKey),
                })
              : tp('next.openingNow', { game: t(opening.next.titleKey) })
            : tp('next.openingDone')}
          {opening.waiting.length > 0 ? (
            <>
              {' '}
              {tp('next.waitingLetters', {
                games: opening.waiting.map((g) => t(g.titleKey)).join(', '),
              })}
            </>
          ) : null}
        </p>
      ) : null}
      {info.games.length > 0 ? (
        <ul class="next-games">
          {info.games.map((row) => {
            const { game, step } = row;
            return (
              <li key={game.id}>
                <span lang="it">
                  {t(game.titleKey)} · {stepLabel(row.stageId)} ·{' '}
                  {tp('next.level', { level: row.level })}
                </span>
                <span
                  class="bar"
                  role="progressbar"
                  aria-label={tp('next.barLabel', { game: t(game.titleKey) })}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(100 * step.bar)}
                >
                  <span class="fill" style={{ width: `${100 * step.bar}%` }} />
                </span>
                <span class="note">
                  {tp('next.count', {
                    good: step.good,
                    needed: step.needed,
                    secure: step.secure,
                    total: step.total,
                    secureNeeded: step.secureNeeded,
                  })}{' '}
                  {status(row)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p class="note">{tp('next.none')}</p>
      )}
      {rests.length > 0 ? (
        <ul class="next-rests" data-testid="next-rests">
          {rests.map((r) => (
            <li key={r.game.id}>
              <span lang="it">{t(r.game.titleKey)}</span>:{' '}
              {tp(r.today ? 'next.restedToday' : 'next.restedEasier', { date: day(r.at) })}
            </li>
          ))}
        </ul>
      ) : null}
      <p class="note">{tp('next.help')}</p>
    </section>
  );
}
