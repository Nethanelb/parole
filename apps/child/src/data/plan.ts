/**
 * Her learning plan (S22): both frontiers, the gap and her pace, read from storage and handed
 * to core's `learningPlan`. Sessions (`PlayScreen`), her home bars and the parent area all use it.
 */
import { itemUnitsOf, type LessonPack, unitDefs, unitItems } from '@parole/content';
import {
  type Frontiers,
  frontiers,
  type LearningPlan,
  learningPlan,
  type PlayedSession,
  type Progress,
  schoolStale,
  sessionPace,
  splitSessions,
  trackWideGap,
  wideGapNote,
} from '@parole/core';
import { attemptsRepo, createAttemptsRepo } from './attempts';
import { getDb, type ParoleDb } from './db';
import { getClassSchool } from './pack';
import { createSettingsRepo, settingsRepo } from './settings';

/** Her recent attempts are enough for her pace. */
const PACE_WINDOW_MS = 30 * 86_400_000;

export interface HerPlan {
  plan: LearningPlan;
  frontiers: Frontiers;
  /** Units assumed taught because the ticks are old (shown to parents as "assumed"). */
  assumed: string[];
  /** The ticks are old (or never set): ask "Which letter this week?". */
  stale: boolean;
  /** The gap has been wide for 2 weeks: the neutral note for the parents. */
  wideGapNote: boolean;
  /** Her sessions of the last 30 days (core's `splitSessions`): each game's ladder (S22d). */
  sessions: PlayedSession[];
}

/**
 * The plan for `pack` (her class pack, from `getActivePack`) and `progress`. With `remember`, a
 * gap that became wide (or narrowed) is saved (`wideGapSince`); test mode passes false.
 */
export async function getLearningPlan(
  pack: LessonPack,
  progress: Progress,
  {
    now = Date.now(),
    remember = true,
    source = getDb,
  }: { now?: number; remember?: boolean; source?: () => ParoleDb } = {},
): Promise<HerPlan> {
  const settings = source === getDb ? settingsRepo : createSettingsRepo(source);
  const attempts = source === getDb ? attemptsRepo : createAttemptsRepo(source);
  const [{ record, school, assumed }, recent, since] = await Promise.all([
    getClassSchool(settings, now),
    attempts.since(now - PACE_WINDOW_MS),
    settings.get('wideGapSince'),
  ]);
  const order = pack.curriculum.flatMap((s) => s.units);
  const items = unitItems(pack, pack.words, order);
  const f = frontiers({ taught: school.taught, assumed }, items, progress);
  const plan = learningPlan({
    units: unitDefs(pack),
    frontiers: f,
    pace: sessionPace(recent, progress),
    unitItems: items,
    itemUnits: itemUnitsOf(pack),
  });
  const wide = trackWideGap(since, f.gap.length, now);
  if (remember && wide !== since) await settings.set('wideGapSince', wide);
  return {
    plan,
    frontiers: f,
    assumed,
    stale: schoolStale(record, now),
    wideGapNote: wideGapNote(wide, now),
    sessions: splitSessions(recent),
  };
}
