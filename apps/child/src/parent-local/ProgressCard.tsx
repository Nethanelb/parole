/** Progress: first-try accuracy per skill, trickiest words, letter mix-ups, and this week. */
import { tp } from '../i18n';
import type { PairRow, SkillRow, TrickyWord } from './stats';

export interface ProgressCardProps {
  skills: readonly SkillRow[];
  tricky: readonly TrickyWord[];
  pairs: readonly PairRow[];
  newThisWeek: number;
  minutesThisWeek: number;
}

export function ProgressCard({
  skills,
  tricky,
  pairs,
  newThisWeek,
  minutesThisWeek,
}: ProgressCardProps) {
  return (
    <section class="card" aria-labelledby="p-progress">
      <h2 id="p-progress">{tp('progress.title')}</h2>
      <p>
        <b>{tp('progress.newWords', { n: newThisWeek })}</b>
        <br />
        {tp('progress.time', { n: minutesThisWeek })}
      </p>
      <div class="stats">
        {skills.map((s) => (
          <div key={s.skill} class="stat">
            <div>
              {tp(`skill.${s.skill}`)}{' '}
              {s.pct === undefined ? (
                <span class="note">— {tp('progress.notYet')}</span>
              ) : (
                <>
                  <b>{s.pct}%</b>{' '}
                  <span class="note">{tp('progress.firstTry', { n: s.answers })}</span>
                </>
              )}
            </div>
            <div
              class="bar"
              role="progressbar"
              aria-label={tp(`skill.${s.skill}`)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={s.pct ?? 0}
            >
              <i style={{ width: `${s.pct ?? 0}%` }} />
            </div>
          </div>
        ))}
      </div>
      {tricky.length > 0 ? (
        <p>
          <b>{tp('progress.tricky')}</b> {tricky.map((w) => `${w.text} (${w.misses})`).join(', ')}
        </p>
      ) : (
        <p class="note">{tp('progress.trickyNone')}</p>
      )}
      {pairs.length > 0 ? (
        <p>
          <b>{tp('progress.pairs')}</b>{' '}
          {pairs
            .map((p) => tp('progress.pair', { pair: p.pair, misses: p.misses, answers: p.answers }))
            .join(', ')}
        </p>
      ) : (
        <p class="note">{tp('progress.pairsNone')}</p>
      )}
    </section>
  );
}
