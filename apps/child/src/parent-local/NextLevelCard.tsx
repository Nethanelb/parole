/**
 * Next level: per game, how many items at her step are mastered against what its Sfida needs,
 * and which games the next stage opens. The real numbers, for the parents (her home screen shows
 * the same bars without numbers, never moving backwards).
 */
import { t, tp } from '../i18n';
import type { LevelInfo } from '../screens/levelProgress';

export interface NextLevelCardProps {
  info: LevelInfo;
  /** Label of the stage she plays at now. */
  stageLabel: string;
}

export function NextLevelCard({ info, stageLabel }: NextLevelCardProps) {
  const { next } = info;
  return (
    <section class="card" aria-labelledby="p-next">
      <h2 id="p-next">{tp('next.title')}</h2>
      <p>
        <b>{tp('next.now')}</b> <span lang="it">{stageLabel}</span>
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
          {info.games.map(({ game, step, waiting }) => (
            <li key={game.id}>
              <span lang="it">{t(game.titleKey)}</span>
              <span
                class="bar"
                role="progressbar"
                aria-label={tp('next.barLabel', { game: t(game.titleKey) })}
                aria-valuemin={0}
                aria-valuemax={step.total}
                aria-valuenow={step.mastered}
              >
                <span class="fill" style={{ width: `${(100 * step.mastered) / step.total}%` }} />
                <span
                  class="mark"
                  style={{ left: `${(100 * step.needed) / step.total}%` }}
                  aria-hidden="true"
                />
              </span>
              <span class="note">
                {tp('next.count', { m: step.mastered, total: step.total, needed: step.needed })}{' '}
                {step.ready
                  ? waiting
                    ? tp('next.waiting')
                    : tp('next.ready')
                  : step.mastered >= step.needed
                    ? tp('next.held')
                    : tp('next.toGo', { n: step.needed - step.mastered })}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p class="note">{tp('next.none')}</p>
      )}
      <p class="note">{tp('next.help')}</p>
    </section>
  );
}
