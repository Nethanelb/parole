/**
 * Next level (S22d): per game, its own step, its good sessions and secure items against what its
 * Sfida needs, whether it is paused, and which games the next stage opens. The real numbers, for
 * the parents (her home screen shows the same bars without numbers, never moving backwards).
 */
import { t, tp } from '../i18n';
import type { GameLevel, LevelInfo } from '../screens/levelProgress';

export interface NextLevelCardProps {
  info: LevelInfo;
  /** A step's label (`info.stageId` is the furthest step any game has reached). */
  stepLabel: (stageId: string) => string;
}

function status({ step, waiting, aheadOfClass }: GameLevel): string {
  if (step.paused) return tp('next.paused');
  if (step.ready) return waiting ? tp('next.waiting') : tp('next.ready');
  if (aheadOfClass) return tp('next.held');
  if (!step.sessionsOk) return tp('next.toGo', { n: step.needed - step.good });
  return tp('next.secureToGo', { n: Math.max(0, step.secureNeeded - step.secure) });
}

export function NextLevelCard({ info, stepLabel }: NextLevelCardProps) {
  const { next } = info;
  return (
    <section class="card" aria-labelledby="p-next">
      <h2 id="p-next">{tp('next.title')}</h2>
      <p>
        <b>{tp('next.now')}</b> <span lang="it">{stepLabel(info.stageId)}</span>
        <br />
        <b>{tp('next.next')}</b> {next ? <span lang="it">{next.label}</span> : tp('next.last')}
      </p>
      {next && next.newGames.length > 0 ? (
        <p data-testid="next-games">
          {tp('next.newGames', { n: next.newGames.length })}{' '}
          <span lang="it">{next.newGames.map((g) => t(g.titleKey)).join(', ')}</span>
        </p>
      ) : null}
      {info.games.length > 0 ? (
        <ul class="next-games">
          {info.games.map((row) => {
            const { game, step } = row;
            return (
              <li key={game.id}>
                <span lang="it">
                  {t(game.titleKey)} · {stepLabel(row.stageId)}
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
      <p class="note">{tp('next.help')}</p>
    </section>
  );
}
