/**
 * Her letter mix-ups (S23): which voicing and mirror pairs she swaps (core's `confusionFlags`,
 * from her log), what that changes in a session (`confusionPlan`), and the items held back so
 * no session meets both letters of a pair as new (`heldItems`). Sessions and the parent area
 * both read it; the log stays the source of truth.
 */
import { itemLettersOf, type LessonPack } from '@parole/content';
import {
  type ConfusionFlag,
  type ConfusionPlan,
  confusionFlags,
  confusionPlan,
  heldItems,
  type Progress,
} from '@parole/core';
import { attemptsRepo, createAttemptsRepo } from './attempts';
import { getDb, type ParoleDb } from './db';
import { getClassSchool } from './pack';
import { createSettingsRepo, settingsRepo } from './settings';

/** Swaps older than this no longer count. */
export const CONFUSION_WINDOW_MS = 60 * 86_400_000;

/** A letter's item in Il suono della lettera: what "secure alone" is measured on. */
export const letterItem = (letter: string): string => `sound:${letter}`;

export interface HerConfusions {
  flags: ConfusionFlag[];
  plan: ConfusionPlan;
  /** Unmet items she must not meet this session (a held-back letter). */
  held: Set<string>;
}

/**
 * Her mix-ups for `pack` (her class pack, from `getActivePack`). `items` are the ids of every
 * game's own items (letters, syllables), so a letter met only in a letter game counts as met.
 */
export async function getConfusions(
  pack: LessonPack,
  progress: Progress,
  items: readonly string[],
  { now = Date.now(), source = getDb }: { now?: number; source?: () => ParoleDb } = {},
): Promise<HerConfusions> {
  const settings = source === getDb ? settingsRepo : createSettingsRepo(source);
  const attempts = source === getDb ? attemptsRepo : createAttemptsRepo(source);
  const [{ school, assumed }, recent] = await Promise.all([
    getClassSchool(settings, now),
    attempts.since(now - CONFUSION_WINDOW_MS),
  ]);
  const units = new Set([...school.taught, ...assumed]);
  const taught = new Set(pack.units.filter((u) => units.has(u.id)).flatMap((u) => u.letters));
  const texts = new Map(pack.words.map((w) => [w.id, w.text]));
  const flags = confusionFlags(recent, {
    cfg: pack.language,
    taught,
    textOf: (id) => texts.get(id),
  });
  const lettersOf = itemLettersOf(pack);
  // Her class's order: the step that first teaches the letter.
  const order = (letter: string) =>
    pack.curriculum.find((s) => s.letters.includes(letter))?.order ?? Number.POSITIVE_INFINITY;
  const all = [...pack.words.map((w) => w.id), ...items];
  const held = heldItems(
    all.map((id) => ({ id, letters: lettersOf(id) })),
    progress,
    pack.language,
    order,
  );
  return { flags, plan: confusionPlan(flags, progress, letterItem), held };
}
