/**
 * Report texts (S19c): a parent's problem report and the week summary, as plain Markdown
 * for Claude to read after `pnpm reports`. Pure functions: the card loads the data.
 * No names: the attempts log holds ids, words and timings only.
 */
import type { Attempt } from '@parole/core';
import type { LogEvent } from '../data';

export interface ReportContext {
  version: string;
  online: boolean;
  /** Clips ready offline, or null if the app can't tell. */
  audio: { ready: number; total: number } | null;
  testMode: boolean;
  /** The step her class is on (S20: a default stage id, or its units joined by `+`). */
  stageId: string;
  /** The units her class has done, space separated. */
  units?: string;
  /** Her step if checks moved her ahead of the class stage. */
  unlocked?: string;
  userAgent: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date and time, `2026-12-17 10:42:05`. */
export function stamp(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${clock(ts)}`;
}

function clock(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function day(ts: number): string {
  return stamp(ts).slice(0, 10);
}

export function eventLine(e: LogEvent): string {
  const data = Object.entries(e.data ?? {})
    .map(([k, v]) => `${k}=${typeof v === 'string' && /\s/.test(v) ? JSON.stringify(v) : v}`)
    .join(' ');
  return `${clock(e.ts)} ${e.kind}${data ? ` ${data}` : ''}`;
}

export function attemptLine(a: Attempt): string {
  const result = a.correctFirstTry ? '✓ first try' : `✗ picked "${a.wrongChoice ?? '?'}"`;
  const tries = a.tries && a.tries > 1 ? `, ${a.tries} tries` : '';
  const picture = a.pictureShown ? ', picture shown' : '';
  return `${clock(a.ts)} ANSWER ${a.gameId} ${a.itemId} (${a.role}) ${result}${tries}, ${(
    a.responseMs / 1000
  ).toFixed(1)} s${picture}`;
}

/** Events and answers in one list, oldest first; the newest `max` lines. */
export function timeline(
  events: readonly LogEvent[],
  attempts: readonly Attempt[],
  max: number,
): string[] {
  const rows = [
    ...events.map((e) => ({ ts: e.ts, line: eventLine(e) })),
    ...attempts.map((a) => ({ ts: a.ts, line: attemptLine(a) })),
  ].sort((x, y) => x.ts - y.ts);
  return rows.slice(Math.max(0, rows.length - max)).map((r) => r.line);
}

function deviceLines(ctx: ReportContext): string[] {
  const audio = ctx.audio ? `${ctx.audio.ready} of ${ctx.audio.total}` : 'unknown';
  return [
    `- App: ${ctx.version}`,
    `- Online: ${ctx.online ? 'yes' : 'no'} · sounds ready offline: ${audio} · test mode: ${
      ctx.testMode ? 'on' : 'off'
    }`,
    `- Class stage: ${ctx.stageId}${ctx.unlocked ? ` · her step: ${ctx.unlocked}` : ''}`,
    ...(ctx.units ? [`- Class units: ${ctx.units}`] : []),
    `- Browser: ${ctx.userAgent}`,
  ];
}

/** The answer given in a logged round: same item, within 10 minutes after it was shown. */
export function answerFor(round: LogEvent, attempts: readonly Attempt[]): Attempt | undefined {
  return attempts.find(
    (a) => a.itemId === round.data?.item && a.ts >= round.ts && a.ts - round.ts < 10 * 60_000,
  );
}

export interface ProblemInput {
  note: string;
  /** The round the parent pointed at (a `round` event), if any. */
  round?: LogEvent;
  ctx: ReportContext;
  /** Recent events and answers, oldest first (the builder keeps the newest `maxLines`). */
  events: readonly LogEvent[];
  attempts: readonly Attempt[];
  now: number;
  maxLines: number;
}

export function buildProblemReport(input: ProblemInput): string {
  const { round } = input;
  const answer = round ? answerFor(round, input.attempts) : undefined;
  const roundLines = round
    ? [
        `- Shown: ${stamp(round.ts)} ${eventLine(round).slice(9)}`,
        answer
          ? `- Answer: ${attemptLine(answer).slice(9)}`
          : '- Answer: none saved (test mode, or she left the round)',
      ]
    : ['- Not about one round.'];
  return [
    `# Parole problem report, ${stamp(input.now)}`,
    '',
    '## What the parent says',
    '',
    input.note.trim() || '(no note)',
    '',
    '## The round',
    '',
    ...roundLines,
    '',
    '## Device',
    '',
    ...deviceLines(input.ctx),
    '',
    `## Timeline (newest ${input.maxLines} lines at most)`,
    '',
    '```',
    ...timeline(input.events, input.attempts, input.maxLines),
    '```',
  ].join('\n');
}

const pct = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : '-');

function countBy<T>(rows: readonly T[], key: (r: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const r of rows) out.set(key(r), [...(out.get(key(r)) ?? []), r]);
  return out;
}

export interface WeekInput {
  ctx: ReportContext;
  /** The week's answers and events. */
  attempts: readonly Attempt[];
  events: readonly LogEvent[];
  now: number;
  /** Most wrong picks listed. */
  maxPicks: number;
}

/** Her week: when she played, how each game went, what she mixed up, comfort and errors. */
export function buildWeekReport(input: WeekInput): string {
  const { attempts, events } = input;
  const firstTry = (rows: readonly Attempt[]) =>
    `${rows.length} rounds, first try ${pct(rows.filter((a) => a.correctFirstTry).length, rows.length)}`;

  const days = [...countBy(attempts, (a) => day(a.ts))].map(
    ([d, rows]) => `- ${d}: ${firstTry(rows)}`,
  );
  const games = [...countBy(attempts, (a) => a.gameId)]
    .sort((x, y) => y[1].length - x[1].length)
    .map(([g, rows]) => {
      const slow = rows.map((a) => a.responseMs).sort((x, y) => x - y);
      const median = slow[Math.floor(slow.length / 2)] ?? 0;
      return `- ${g}: ${firstTry(rows)}, median answer ${(median / 1000).toFixed(1)} s`;
    });
  const picks = [
    ...countBy(
      attempts.filter((a) => !a.correctFirstTry),
      (a) => `${a.gameId} ${a.itemId} → "${a.wrongChoice ?? '?'}"`,
    ),
  ]
    .sort((x, y) => y[1].length - x[1].length)
    .slice(0, input.maxPicks)
    .map(([k, rows]) => `- ${k}${rows.length > 1 ? ` ×${rows.length}` : ''}`);
  const kinds = countBy(events, (e) => e.kind);
  const n = (k: string) => kinds.get(k)?.length ?? 0;
  const fails = [...countBy(kinds.get('audio-fail') ?? [], (e) => String(e.data?.clip))].map(
    ([c, rows]) => `- ${c} ×${rows.length}: ${rows.at(-1)?.data?.why ?? ''}`,
  );
  const errors = [...(kinds.get('error') ?? []), ...(kinds.get('warn') ?? [])]
    .slice(-8)
    .map((e) => `- ${stamp(e.ts)} ${e.data?.message ?? e.kind}`);

  return [
    `# Parole week summary, ${stamp(input.now)}`,
    '',
    '## Device',
    '',
    ...deviceLines(input.ctx),
    '',
    '## Days',
    '',
    ...(days.length ? days : ['- No rounds this week.']),
    '',
    '## Games',
    '',
    ...(games.length ? games : ['- None.']),
    '',
    `## Wrong first picks (top ${input.maxPicks})`,
    '',
    ...(picks.length ? picks : ['- None.']),
    '',
    '## Comfort and problems',
    '',
    `- Sessions started: ${n('session-start')}, finished: ${n('session-end')}`,
    `- Calm corner opened: ${n('calm')}`,
    `- Misses (all tries): ${n('miss')}`,
    `- Sound failures: ${n('audio-fail')}`,
    ...fails.slice(0, 10),
    `- Errors and warnings: ${n('error') + n('warn')}`,
    ...errors,
  ].join('\n');
}
