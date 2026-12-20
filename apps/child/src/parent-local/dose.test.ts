import { describe, expect, it } from 'vitest';
import { doseOf } from './dose';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const TZ = { timeZone: 'Europe/Rome' };
/** Thursday 2027-01-07, 18:00 in Rome. */
const NOW = Date.UTC(2027, 0, 7, 17);
/** Monday 2027-01-04, 17:00 in Rome. */
const MONDAY = Date.UTC(2027, 0, 4, 16);

/** A stretch of answers one minute apart: `n` answers ≈ (n - 1) min + 20 s. */
const stretch = (start: number, n: number) => Array.from({ length: n }, (_, i) => start + i * MIN);

describe('daily dose (S24)', () => {
  it('counts the days she played this week (Monday to today) and minutes on each', () => {
    const ts = [...stretch(MONDAY, 11), ...stretch(MONDAY + 2 * DAY, 7)];
    const dose = doseOf(ts, NOW, TZ);
    expect(dose.daysThisWeek).toBe(2);
    expect(dose.week.map((d) => d.minutes)).toEqual([10, 0, 6, 0]); // Mon Tue Wed Thu
    expect(dose.minutesPerDay).toBe(8);
  });

  it('counts last week apart, and nothing from before it', () => {
    const ts = [
      ...stretch(MONDAY - 7 * DAY, 3), // last Monday
      ...stretch(MONDAY - 3 * DAY, 3), // last Friday
      ...stretch(MONDAY - 1 * DAY, 3), // last Sunday
      ...stretch(MONDAY - 9 * DAY, 3), // two weeks ago: left out
    ];
    const dose = doseOf(ts, NOW, TZ);
    expect(dose.daysLastWeek).toBe(3);
    expect(dose.daysThisWeek).toBe(0);
    expect(dose.minutesPerDay).toBeUndefined();
  });

  it("uses the device's calendar days: 23:30 and 00:30 in Rome are two days", () => {
    const lateMonday = Date.UTC(2027, 0, 4, 22, 30); // 23:30 in Rome
    const dose = doseOf([lateMonday, lateMonday + 60 * MIN], NOW, TZ);
    expect(dose.daysThisWeek).toBe(2);
    expect(dose.week[0]?.minutes).toBe(1); // a short day still shows as at least 1 min
  });

  it('a week starts on Monday: on a Monday only today is in it', () => {
    const dose = doseOf(stretch(MONDAY, 2), MONDAY + 2 * MIN, TZ);
    expect(dose.week).toHaveLength(1);
    expect(dose.daysThisWeek).toBe(1);
  });
});
