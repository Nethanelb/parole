/**
 * Gathers what a report needs from this phone and stores it (S19c). The texts are built by
 * `build.ts`; this file only loads, fits and saves.
 */
import type { Attempt } from '@parole/core';
import { audioReadiness } from '../audio';
import {
  classPosition,
  eventsRepo,
  getActivePack,
  getSchool,
  type LogEvent,
  type ReportRow,
  reportsRepo,
  settingsRepo,
} from '../data';
import { buildProblemReport, buildWeekReport, type ReportContext } from './build';
import { fitReport, issueBody, issueUrl, sealReport } from './send';

/** How far back a problem report's timeline reaches. */
export const PROBLEM_WINDOW_MS = 2 * 60 * 60_000;
export const WEEK_MS = 7 * 24 * 60 * 60_000;
const SUMMARY_CHARS = 60;

export async function reportContext(version: string): Promise<ReportContext> {
  const [pack, school, unlocked, testMode, audio] = await Promise.all([
    getActivePack(),
    getSchool(),
    settingsRepo.get('unlocked'),
    settingsRepo.get('testMode'),
    audioReadiness().catch(() => null),
  ]);
  return {
    version,
    online: navigator.onLine,
    audio,
    testMode,
    stageId: classPosition(pack, school).stageId,
    units: school.taught.join(' '),
    unlocked,
    userAgent: navigator.userAgent,
  };
}

/** Saves a problem report about `round` (or none), with the last two hours around it. */
export async function saveProblem(
  note: string,
  round: LogEvent | undefined,
  log: readonly Attempt[],
  version: string,
  now = Date.now(),
): Promise<void> {
  // A report about an earlier round shows the time around that round, not just the latest.
  const end = round ? Math.max(round.ts + 10 * 60_000, now) : now;
  const from = Math.min(round?.ts ?? now, now) - PROBLEM_WINDOW_MS;
  const [ctx, events] = await Promise.all([reportContext(version), eventsRepo.since(from)]);
  const attempts = log.filter((a) => a.ts >= from && a.ts <= end);
  const text = await fitReport((maxLines) =>
    buildProblemReport({ note, round, ctx, events, attempts, now, maxLines }),
  );
  const line = note.trim().replace(/\s+/g, ' ');
  await reportsRepo.add({
    ts: now,
    kind: 'problem',
    text,
    summary: line.length > SUMMARY_CHARS ? `${line.slice(0, SUMMARY_CHARS)}…` : line,
  });
}

/** Saves the summary of her last 7 days. */
export async function saveWeek(
  log: readonly Attempt[],
  version: string,
  summary: string,
  now = Date.now(),
): Promise<void> {
  const from = now - WEEK_MS;
  const [ctx, events] = await Promise.all([reportContext(version), eventsRepo.since(from)]);
  const attempts = log.filter((a) => a.ts >= from);
  const text = await fitReport((maxPicks) =>
    buildWeekReport({ ctx, attempts, events, now, maxPicks: Math.min(maxPicks, 60) }),
  );
  await reportsRepo.add({ ts: now, kind: 'week', text, summary });
}

/** Seals and opens the GitHub issue, then marks the report sent. */
export async function sendReport(row: ReportRow, open = window.open.bind(window)): Promise<void> {
  const sealed = await sealReport(row.text);
  open(issueUrl(row.kind, row.ts, sealed), '_blank', 'noopener');
  if (row.id !== undefined) await reportsRepo.markSent(row.id);
}

/** Copies the sealed issue body; false if the clipboard refused. */
export async function copyReport(row: ReportRow): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(issueBody(await sealReport(row.text)));
    if (row.id !== undefined) await reportsRepo.markSent(row.id);
    return true;
  } catch {
    return false;
  }
}
