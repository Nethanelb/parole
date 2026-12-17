/**
 * The pack sessions are built from: the base pack plus the parents' notebook words, with her
 * class's order of units as its curriculum (S20: content's `classPack`).
 */
import { classPack, type LessonPack, loadLanguage, unitDefs, type Word } from '@parole/content';
import {
  type CurriculumPosition,
  normaliseSchool,
  playPosition,
  taughtFromStage,
} from '@parole/core';
import { getDb, type NotebookWord, type ParoleDb } from './db';
import { createSettingsRepo, type SchoolRecord, type SettingsRepo, settingsRepo } from './settings';

let base: LessonPack | undefined;

/** The base pack, on the default order of units. */
export function basePack(): LessonPack {
  base ??= loadLanguage('it');
  return base;
}

/** Notebook words replace base words with the same id; the others are appended. */
export function mergeWords(baseWords: readonly Word[], local: readonly Word[]): Word[] {
  const byId = new Map(local.map((w) => [w.id, w]));
  const merged = baseWords.map((w) => byId.get(w.id) ?? w);
  const baseIds = new Set(baseWords.map((w) => w.id));
  return merged.concat(local.filter((w) => !baseIds.has(w.id)));
}

/** A notebook word as a plain pack `Word` (without what she wrote). */
function toWord({ wrote: _wrote, ...word }: NotebookWord): Word {
  return word;
}

/**
 * What her class has done: the units the parents ticked or, before they tick any, the old
 * class stage as units (migration from `position`, S20). Always consistent (`normaliseSchool`).
 */
export async function getSchool(settings: SettingsRepo = settingsRepo): Promise<SchoolRecord> {
  const units = unitDefs(basePack());
  const stored = await settings.get('schoolUnits');
  if (stored) return { ...stored, ...normaliseSchool(units, stored) };
  const position = await settings.get('position');
  return {
    ...normaliseSchool(units, taughtFromStage(units, position.stageId)),
    setBy: position.setBy,
    ts: position.ts,
  };
}

/**
 * Her class's pack: base and notebook words, staged on her class's steps. Can be passed
 * straight to core's `buildSession` as its `SessionPack`.
 */
export async function getActivePack(
  source: () => ParoleDb = getDb,
  settings: SettingsRepo = source === getDb ? settingsRepo : createSettingsRepo(source),
): Promise<LessonPack> {
  const pack = basePack();
  const [local, school] = await Promise.all([source().localWords.toArray(), getSchool(settings)]);
  const words = local.length === 0 ? pack.words : mergeWords(pack.words, local.map(toWord));
  return classPack({ ...pack, words }, school);
}

/** The step her class is on in `pack` (a class pack): the step of this week's units. */
export function classPosition(pack: LessonPack, school: SchoolRecord): CurriculumPosition {
  const newest = new Set(school.newest);
  const step = pack.curriculum.find((s) => s.units.some((u) => newest.has(u)));
  return {
    stageId: step?.id ?? pack.curriculum[0]?.id ?? '',
    setBy: school.setBy,
    ts: school.ts,
  };
}

/** Ids of notebook words she misspelled (core's `hard`: they come up more often). */
export async function getHardWords(source: () => ParoleDb = getDb): Promise<Set<string>> {
  const local = await source().localWords.toArray();
  return new Set(local.filter((w) => w.wrote.trim() !== '').map((w) => w.id));
}

/** The step she plays at in `pack`: the later of her class's step and the step she unlocked. */
export async function getPlayPosition(pack: LessonPack): Promise<CurriculumPosition> {
  const [school, unlocked] = await Promise.all([getSchool(), settingsRepo.get('unlocked')]);
  return playPosition(pack, classPosition(pack, school), unlocked);
}
