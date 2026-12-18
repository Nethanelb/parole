/**
 * The pack sessions are built from: the base pack plus the parents' notebook words, with her
 * class's order of units as its curriculum (S20: content's `classPack`).
 */
import {
  bankSample,
  classPack,
  type LessonPack,
  loadLanguage,
  unitDefs,
  type Word,
} from '@parole/content';
import {
  type CurriculumPosition,
  driftSchool,
  furthestPosition,
  gamePosition,
  MAX_STEPS_AHEAD,
  normaliseSchool,
  playPosition,
  stepSince,
  taughtFromStage,
} from '@parole/core';
import { getDb, type NotebookWord, type ParoleDb } from './db';
import { createSettingsRepo, type SchoolRecord, type SettingsRepo, settingsRepo } from './settings';

let base: LessonPack | undefined;

/**
 * The base pack, on the default order of units. Test builds (`--mode test`: e2e and unit tests)
 * keep a sample of the word bank (`bankSample`), and vite.config.ts ships only its clips.
 */
export function basePack(): LessonPack {
  if (!base) {
    const full = loadLanguage('it');
    base = import.meta.env.MODE === 'test' ? { ...full, words: bankSample(full.words) } : full;
  }
  return base;
}

/**
 * Notebook words replace base words with the same id; the others are appended. A notebook word
 * with no emoji keeps the base word's pictogram (S22c): the parents' form has no pictograms.
 */
export function mergeWords(baseWords: readonly Word[], local: readonly Word[]): Word[] {
  const byId = new Map(local.map((w) => [w.id, w]));
  const merged = baseWords.map((w) => {
    const own = byId.get(w.id);
    if (!own) return w;
    return own.emoji === '' && w.pictogram !== undefined ? { ...own, pictogram: w.pictogram } : own;
  });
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

/** What her class has done as the app uses it (S22): the parents' ticks plus assumed units. */
export interface ClassSchool {
  /** The parents' ticks, as stored. */
  record: SchoolRecord;
  /** The ticks plus `assumed` (core's `driftSchool`): what pools, steps and games follow. */
  school: SchoolRecord;
  /** Units assumed taught because the ticks are old. */
  assumed: string[];
}

/** Her class's units with the slow drift applied when the parents haven't updated them. */
export async function getClassSchool(
  settings: SettingsRepo = settingsRepo,
  now = Date.now(),
): Promise<ClassSchool> {
  const record = await getSchool(settings);
  const { school, assumed } = driftSchool(unitDefs(basePack()), record, now);
  return { record, school: { ...record, ...school }, assumed };
}

/**
 * Her class's pack: base and notebook words, staged on her class's steps (with assumed units,
 * S22). Can be passed straight to core's `buildSession` as its `SessionPack`.
 */
export async function getActivePack(
  source: () => ParoleDb = getDb,
  settings: SettingsRepo = source === getDb ? settingsRepo : createSettingsRepo(source),
  now = Date.now(),
): Promise<LessonPack> {
  const pack = basePack();
  const [local, { school }] = await Promise.all([
    source().localWords.toArray(),
    getClassSchool(settings, now),
  ]);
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

/** Her class's step, each game's step and the furthest step any game has reached. */
export interface Positions {
  classPos: CurriculumPosition;
  /** The furthest step of any game (S22d): which games are open, the home's step. */
  play: CurriculumPosition;
  /** One game's step (core's `gamePosition`), at most `MAX_STEPS_AHEAD` past the class. */
  game: (gameId: string) => CurriculumPosition;
  /** When one game's current step began (core's `stepSince`). */
  since: (gameId: string) => number;
}

/** Her class's step and the steps she plays at (at most `MAX_STEPS_AHEAD` past the class). */
export async function getPositions(pack: LessonPack, now = Date.now()): Promise<Positions> {
  const [{ school }, unlocked, steps] = await Promise.all([
    getClassSchool(settingsRepo, now),
    settingsRepo.get('unlocked'),
    settingsRepo.get('gameSteps'),
  ]);
  const classPos = classPosition(pack, school);
  const game = (id: string) => gamePosition(pack, classPos, unlocked, steps, id, MAX_STEPS_AHEAD);
  const base = playPosition(pack, classPos, unlocked, MAX_STEPS_AHEAD);
  const play = furthestPosition(pack, Object.keys(steps).map(game), base);
  return { classPos, play, game, since: (id) => stepSince(steps, id, game(id)) };
}

/** The step she plays at in `pack`: the later of her class's step and the step she unlocked. */
export async function getPlayPosition(pack: LessonPack): Promise<CurriculumPosition> {
  return (await getPositions(pack)).play;
}
