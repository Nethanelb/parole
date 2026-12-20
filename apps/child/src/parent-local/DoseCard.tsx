/**
 * Daily practice (S24): days played this week, minutes on each day, and one gentle line. For the
 * parents only: she sees her stars, never days, minutes or streaks.
 */
import { tp } from '../i18n';
import { DOSE_DAYS_AIM, DOSE_MINUTES_MAX, DOSE_MINUTES_MIN, type Dose } from './dose';

const DAY_MS = 86_400_000;
const dayName = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });

export function DoseCard({ dose }: { dose: Dose }) {
  const { daysThisWeek: n, daysLastWeek, minutesPerDay } = dose;
  const line =
    n === 0
      ? tp('dose.none')
      : n <= DOSE_DAYS_AIM
        ? tp('dose.days', { n, aim: DOSE_DAYS_AIM })
        : tp('dose.daysMore', { n });
  return (
    <section class="card" aria-labelledby="p-dose">
      <h2 id="p-dose">{tp('dose.title')}</h2>
      <p data-testid="dose">
        <b>{line}</b>
        {minutesPerDay === undefined ? null : (
          <>
            <br />
            {tp('dose.minutes', { n: minutesPerDay })}
          </>
        )}
        <br />
        <span class="note">{tp('dose.lastWeek', { n: daysLastWeek })}</span>
      </p>
      <ul class="dose-week" aria-label={tp('dose.weekLabel')}>
        {dose.week.map((d) => (
          <li key={d.day} data-played={d.minutes > 0 ? 'yes' : 'no'}>
            <b>{dayName.format(new Date(d.day * DAY_MS))}</b>{' '}
            {d.minutes > 0 ? tp('dose.dayMinutes', { n: d.minutes }) : '—'}
          </li>
        ))}
      </ul>
      <p class="note">
        {tp('dose.help', { aim: DOSE_DAYS_AIM, min: DOSE_MINUTES_MIN, max: DOSE_MINUTES_MAX })}
      </p>
    </section>
  );
}
