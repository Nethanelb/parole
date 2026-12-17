import type { Attempt } from '@parole/core';
import { describe, expect, it } from 'vitest';
import type { LogEvent } from '../data';
import { attempt } from '../data/testing';
import {
  answerFor,
  buildProblemReport,
  buildWeekReport,
  eventLine,
  type ReportContext,
  timeline,
} from './build';

const ctx: ReportContext = {
  version: '0.1.0 (2026-12-17, abc1234)',
  online: false,
  audio: { ready: 866, total: 866 },
  testMode: false,
  stageId: 's-t-n',
  userAgent: 'Pixel test',
};
const T0 = new Date(2026, 11, 17, 10, 0, 0).getTime();
const round: LogEvent = {
  id: 5,
  ts: T0,
  kind: 'round',
  data: { game: 'che-lettera', n: 2, item: 'pane', role: 'current', answer: 'p' },
};
const wrong: Attempt = attempt({
  ts: T0 + 4000,
  gameId: 'che-lettera',
  itemId: 'pane',
  correctFirstTry: false,
  wrongChoice: 'b',
  tries: 2,
  responseMs: 3200,
});

describe('report texts', () => {
  it('writes an event as one line, quoting text with spaces', () => {
    expect(eventLine({ ts: T0, kind: 'warn', data: { message: 'could not save', n: 2 } })).toBe(
      '10:00:00 warn message="could not save" n=2',
    );
  });

  it('merges events and answers by time and keeps the newest lines', () => {
    const lines = timeline([round, { ts: T0 + 9000, kind: 'calm' }], [wrong], 2);
    expect(lines).toEqual([
      '10:00:04 ANSWER che-lettera pane (current) ✗ picked "b", 2 tries, 3.2 s',
      '10:00:09 calm',
    ]);
  });

  it('finds the answer given in a logged round', () => {
    expect(answerFor(round, [attempt({ itemId: 'pane', ts: T0 - 1 }), wrong])).toBe(wrong);
    expect(answerFor(round, [])).toBeUndefined();
  });

  it('a problem report has the note, the round, the device and the timeline', () => {
    const text = buildProblemReport({
      note: '  The sound said "bane"  ',
      round,
      ctx,
      events: [round],
      attempts: [wrong],
      now: T0 + 60_000,
      maxLines: 50,
    });
    expect(text).toContain('# Parole problem report, 2026-12-17 10:01:00');
    expect(text).toContain('The sound said "bane"\n');
    expect(text).toContain('- Shown: 2026-12-17 10:00:00 round game=che-lettera n=2 item=pane');
    expect(text).toContain('- Answer: ANSWER che-lettera pane (current) ✗ picked "b"');
    expect(text).toContain('sounds ready offline: 866 of 866');
    expect(text).toContain('- Class stage: s-t-n');
  });

  it('a report about no round says so, and an unanswered round says why', () => {
    const none = buildProblemReport({
      note: 'x',
      ctx,
      events: [],
      attempts: [],
      now: T0,
      maxLines: 5,
    });
    expect(none).toContain('- Not about one round.');
    const left = buildProblemReport({
      note: 'x',
      round,
      ctx,
      events: [],
      attempts: [],
      now: T0,
      maxLines: 5,
    });
    expect(left).toContain('none saved (test mode, or she left the round)');
  });

  it('the week summary counts days, games, wrong picks, calm and sound failures', () => {
    const attempts = [
      wrong,
      attempt({
        ts: T0 + 10_000,
        gameId: 'che-lettera',
        itemId: 'pane',
        correctFirstTry: false,
        wrongChoice: 'b',
      }),
      attempt({ ts: T0 + 20_000, gameId: 'quale-parola', itemId: 'sole' }),
    ];
    const events: LogEvent[] = [
      { ts: T0, kind: 'calm' },
      { ts: T0, kind: 'audio-fail', data: { clip: 'it/w/sole', why: 'offline' } },
      { ts: T0, kind: 'session-start' },
    ];
    const text = buildWeekReport({ ctx, attempts, events, now: T0, maxPicks: 10 });
    expect(text).toContain('- 2026-12-17: 3 rounds, first try 33%');
    expect(text).toContain('- che-lettera: 2 rounds, first try 0%');
    expect(text).toContain('- che-lettera pane → "b" ×2');
    expect(text).toContain('- Calm corner opened: 1');
    expect(text).toContain('- it/w/sole ×1: offline');
  });
});
