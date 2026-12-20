/**
 * Daily dose (S24, research rule 1): how often and how long she practises, for the parents only.
 * Short sessions on most days are the main lever: about `DOSE_DAYS_AIM` days a week, 10–15
 * minutes a day. She never sees any of this (no streaks, nothing lost on a day off).
 *
 * Days are the device's calendar days (core's `dayNumber`), weeks start on Monday. Minutes are
 * estimated from the gaps between answers (`timePlayedMs`, as S16): attempts have no duration.
 */
import { dayNumber } from '@parole/core';
import { timePlayedMs } from './stats';

/** Days a week the plan aims at. */
export const DOSE_DAYS_AIM = 5;
/** Minutes a day the plan aims at (a range, never a target to beat). */
export const DOSE_MINUTES_MIN = 10;
export const DOSE_MINUTES_MAX = 15;

/** Day 0 (1970-01-01) was a Thursday: this makes Monday 0 … Sunday 6. */
const weekday = (day: number) => (((day + 3) % 7) + 7) % 7;

export interface DoseDay {
  /** `dayNumber` of the day. */
  day: number;
  /** Estimated minutes played, rounded; 0 when she didn't play. */
  minutes: number;
}

export interface Dose {
  /** Days she played this week (Monday to today). */
  daysThisWeek: number;
  /** Days she played last week (Monday to Sunday). */
  daysLastWeek: number;
  /** Average minutes on the days she played this week; undefined if none. */
  minutesPerDay: number | undefined;
  /** This week from Monday to today, one entry per day. */
  week: DoseDay[];
}

export interface DoseOptions {
  /** IANA time zone for days (default: the device's). */
  timeZone?: string;
}

/** The dose from answer times (`ts` of the attempts log). */
export function doseOf(timestamps: readonly number[], now: number, opts: DoseOptions = {}): Dose {
  const today = dayNumber(now, opts.timeZone);
  const monday = today - weekday(today);
  const byDay = new Map<number, number[]>();
  for (const ts of timestamps) {
    const day = dayNumber(ts, opts.timeZone);
    if (day < monday - 7 || day > today) continue;
    const list = byDay.get(day) ?? [];
    list.push(ts);
    byDay.set(day, list);
  }
  const week: DoseDay[] = [];
  for (let day = monday; day <= today; day++) {
    const ts = byDay.get(day);
    week.push({ day, minutes: ts ? Math.max(1, Math.round(timePlayedMs(ts) / 60_000)) : 0 });
  }
  const played = week.filter((d) => d.minutes > 0);
  let daysLastWeek = 0;
  for (let day = monday - 7; day < monday; day++) if (byDay.has(day)) daysLastWeek++;
  return {
    daysThisWeek: played.length,
    daysLastWeek,
    minutesPerDay:
      played.length > 0
        ? Math.round(played.reduce((s, d) => s + d.minutes, 0) / played.length)
        : undefined,
    week,
  };
}
