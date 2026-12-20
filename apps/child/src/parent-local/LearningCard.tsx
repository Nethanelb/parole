/**
 * How she is learning (S18c): per letter, first-try accuracy (recent vs earlier), tries and
 * typical answer time with its trend; what the app focuses on next; and the week-by-week history.
 * Plain sentences and a short table, for the parents only.
 */
import { type ConfusionFlag, pairLetters } from '@parole/core';
import { type ParentKey, tp } from '../i18n';
import type { FluencyRow } from './fluency';
import type { LetterRow, WeekRow } from './learning';

export interface LearningCardProps {
  letters: readonly LetterRow[];
  weeks: readonly WeekRow[];
  /** Item names the next sessions lean towards (letters in capitals, words). */
  focus: readonly string[];
  /** The letter pair she mixes up most, e.g. "M/N". */
  topPair?: string;
  /** The pairs she mixes up now (S23 flags): sounds (voicing) and flips (mirror) apart. */
  mixups?: readonly ConfusionFlag[];
  /** S24: letters and syllables she gets right, this week against before. */
  fluency?: readonly FluencyRow[];
}

/** "P and B (on 3 days)": capitals for sounds, lower case for shapes (b/d are about the shape). */
function mixupText(f: ConfusionFlag): string {
  const [a, b] = pairLetters(f.pair);
  const show = (l: string) => (f.kind === 'mirror' ? l : l.toUpperCase());
  return tp('learning.mixup', { a: show(a), b: show(b), days: String(f.days) });
}

const seconds = (ms: number) => (Math.round(ms / 100) / 10).toFixed(1);

export function LearningCard({
  letters,
  weeks,
  focus,
  topPair,
  mixups = [],
  fluency = [],
}: LearningCardProps) {
  const speed = (pick: (r: FluencyRow) => boolean) => {
    const labels = fluency.filter(pick).map((r) => r.label);
    return labels.length > 0 ? labels.join(', ') : '—';
  };
  const sounds = mixups.filter((f) => f.kind === 'voicing').map(mixupText);
  const flips = mixups.filter((f) => f.kind === 'mirror').map(mixupText);
  const needs = letters.filter((l) => l.status === 'needs').map((l) => l.letter.toUpperCase());
  const solid = letters.filter((l) => l.status === 'solid').map((l) => l.letter.toUpperCase());
  const slow = letters.filter((l) => l.status === 'slow').map((l) => l.letter.toUpperCase());
  const focusList = [...focus, ...(topPair ? [tp('learning.pairName', { pair: topPair })] : [])];
  return (
    <section class="card" aria-labelledby="p-learning">
      <h2 id="p-learning">{tp('learning.title')}</h2>
      <p data-testid="focus">
        <b>{tp('learning.focus')}</b>{' '}
        {focusList.length > 0 ? focusList.join(', ') : tp('learning.focusNone')}
      </p>
      <p data-testid="mixups">
        <b>{tp('learning.sounds')}</b>{' '}
        {sounds.length > 0 ? sounds.join(', ') : tp('learning.noneYet')}
        <br />
        <b>{tp('learning.flips')}</b> {flips.length > 0 ? flips.join(', ') : tp('learning.noneYet')}
      </p>
      {sounds.length + flips.length > 0 ? <p class="note">{tp('learning.mixupsHelp')}</p> : null}
      {letters.length > 0 ? (
        <>
          <p>
            <b>{tp('learning.needs')}</b> {needs.length > 0 ? needs.join(', ') : '—'}
            <br />
            <b>{tp('learning.solid')}</b> {solid.length > 0 ? solid.join(', ') : '—'}
            {slow.length > 0 ? (
              <>
                <br />
                <b>{tp('learning.slow')}</b> {slow.join(', ')}
              </>
            ) : null}
          </p>
          <div class="table-wrap">
            <table class="learning">
              <caption class="note">{tp('learning.lettersCaption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{tp('learning.letter')}</th>
                  <th scope="col">{tp('learning.firstTry')}</th>
                  <th scope="col">{tp('learning.tries')}</th>
                  <th scope="col">{tp('learning.time')}</th>
                  <th scope="col">{tp('learning.status')}</th>
                </tr>
              </thead>
              <tbody>
                {letters.map((l) => (
                  <tr key={l.letter} data-letter={l.letter}>
                    <th scope="row">{l.letter.toUpperCase()}</th>
                    <td>
                      {l.recentPct}%
                      {l.earlierPct === undefined ? null : (
                        <span class="note"> {tp('learning.before', { n: l.earlierPct })}</span>
                      )}
                    </td>
                    <td>{l.avgTries === undefined ? '—' : l.avgTries}</td>
                    <td>
                      {tp('learning.seconds', { n: seconds(l.typicalMs) })}
                      {l.trend ? (
                        <span class="note"> {tp(`learning.trend.${l.trend}` as ParentKey)}</span>
                      ) : null}
                    </td>
                    <td>{tp(`learning.status.${l.status}` as ParentKey)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p class="note">{tp('learning.lettersNone')}</p>
      )}
      <h3>{tp('fluency.title')}</h3>
      {fluency.some((r) => r.trend !== undefined || r.slow) ? (
        <p data-testid="fluency">
          <b>{tp('fluency.quicker')}</b> {speed((r) => r.trend === 'quicker')}
          <br />
          <b>{tp('fluency.steady')}</b> {speed((r) => r.trend === 'steady')}
          {fluency.some((r) => r.trend === 'slower') ? (
            <>
              <br />
              <b>{tp('fluency.slower')}</b> {speed((r) => r.trend === 'slower')}
            </>
          ) : null}
          {fluency.some((r) => r.slow) ? (
            <>
              <br />
              <b>{tp('fluency.slow')}</b> {speed((r) => r.slow)}
            </>
          ) : null}
        </p>
      ) : (
        <p class="note" data-testid="fluency">
          {tp('fluency.none')}
        </p>
      )}
      <p class="note">{tp('fluency.help')}</p>
      <h3>{tp('learning.history')}</h3>
      {weeks.length > 0 ? (
        <div class="table-wrap">
          <table class="learning">
            <thead>
              <tr>
                <th scope="col">{tp('learning.week')}</th>
                <th scope="col">{tp('learning.answers')}</th>
                <th scope="col">{tp('learning.firstTry')}</th>
                <th scope="col">{tp('learning.tries')}</th>
                <th scope="col">{tp('learning.time')}</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.week}>
                  <th scope="row">{w.week}</th>
                  <td>{w.answers}</td>
                  <td>{w.pct}%</td>
                  <td>{w.avgTries === undefined ? '—' : w.avgTries}</td>
                  <td>{tp('learning.seconds', { n: seconds(w.typicalMs) })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p class="note">{tp('learning.historyNone')}</p>
      )}
      <p class="note">{tp('learning.help')}</p>
    </section>
  );
}
