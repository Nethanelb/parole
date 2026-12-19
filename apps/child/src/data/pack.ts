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
  type GameSteps,
  gameLevel,
  gamePosition,
  type Level,
  MAX_STEPS_AHEAD,
  normaliseSchool,
  playPosition,
  taughtFromStage,
} from '@parole/core';
import { getDb, type NotebookWord, type ParoleDb } from './db';
import {
  createSettingsRepo,
  type MyStep,
  type SchoolRecord,
  type SettingsRepo,
  settingsRepo,
} from './settings';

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

/** What a position needs to know about a game: listening games follow the class (S22g). */
export interface GameKind {
  id: string;
  byEar?: boolean;
}

/** A pack's steps with their units (a class pack's curriculum). */
type Steps = Pick<LessonPack, 'curriculum'>;

const sortedSteps = (pack: Steps) => pack.curriculum.slice().sort((a, b) => a.order - b.order);

/** The units of every step of `pack` up to `stageId`, included. */
export function unitsUpTo(pack: Steps, stageId: string): string[] {
  const steps = sortedSteps(pack);
  const at = steps.findIndex((s) => s.id === stageId);
  return steps.slice(0, at + 1).flatMap((s) => s.units);
}

/**
 * Her step in `pack` (S22g): the furthest step whose units, and every earlier step's, she has
 * shown; the first step when she has shown none. Kept as units, so it survives the parents
 * ticking the class in another order (the class pack restages on every tick).
 */
export function stepOfUnits(pack: Steps, units: readonly string[]): string {
  const shown = new Set(units);
  const steps = sortedSteps(pack);
  let at = 0;
  for (let i = 0; i < steps.length; i++) {
    if (!(steps[i]?.units ?? []).every((u) => shown.has(u))) break;
    at = i;
  }
  return steps[at]?.id ?? '';
}

/** Her units after a passed Verifica: the next step's added; undefined at the last step. */
export function unitsAfterPass(pack: Steps, units: readonly string[]): string[] | undefined {
  const steps = sortedSteps(pack);
  const at = steps.findIndex((s) => s.id === stepOfUnits(pack, units));
  const next = steps[at + 1];
  if (!next) return undefined;
  return [...new Set([...unitsUpTo(pack, steps[at]?.id ?? ''), ...units, ...next.units])];
}

/** Her units one step back (a parent's "set back"): up to the step before hers. */
export function unitsSetBack(pack: Steps, units: readonly string[]): string[] {
  const steps = sortedSteps(pack);
  const at = steps.findIndex((s) => s.id === stepOfUnits(pack, units));
  return at <= 0 ? unitsUpTo(pack, steps[0]?.id ?? '') : unitsUpTo(pack, steps[at - 1]?.id ?? '');
}

/**
 * Where she played before S22g: the later of her class's step, the shared step from old
 * Sfide (`unlocked`) and each game's own step, at most `MAX_STEPS_AHEAD` past the class.
 */
function oldPlay(
  pack: LessonPack,
  classPos: CurriculumPosition,
  unlocked: string | undefined,
  steps: GameSteps,
): CurriculumPosition {
  const game = (id: string) => gamePosition(pack, classPos, unlocked, steps, id, MAX_STEPS_AHEAD);
  const base = playPosition(pack, classPos, unlocked, MAX_STEPS_AHEAD);
  return furthestPosition(pack, Object.keys(steps).map(game), base);
}

/**
 * Her own step (S22g). The first read starts it where she played then (nothing she had goes
 * away) and stores it; from then on only a passed Verifica moves it (or a parent sets it back).
 */
export async function getMyStep(
  pack: LessonPack,
  classPos: CurriculumPosition,
  settings: SettingsRepo = settingsRepo,
  now = Date.now(),
): Promise<MyStep> {
  const stored = await settings.get('myStep');
  if (stored) return stored;
  const [unlocked, steps] = await Promise.all([
    settings.get('unlocked'),
    settings.get('gameSteps'),
  ]);
  const start: MyStep = {
    units: unitsUpTo(pack, oldPlay(pack, classPos, unlocked, steps).stageId),
    since: now,
    setBy: 'start',
  };
  await settings.set('myStep', start);
  return start;
}

/** Her class's step, her own step, and the step and level each game plays at. */
export interface Positions {
  classPos: CurriculumPosition;
  /** Her own step (S22g): moved by passed Verifiche; the letters reading games use. */
  mine: CurriculumPosition;
  /** The home's step: her own. */
  play: CurriculumPosition;
  /**
   * The step one game plays at: her own for reading games; for listening games the later of
   * hers and the class's (the class's words come first, S22g). Callers apply `stepForGame`.
   */
  game: (game: GameKind) => CurriculumPosition;
  /** When the game's current level at its step began: only later sessions count. */
  since: (game: GameKind) => number;
  /** The game's level from passed Sfide (core's `gameLevel`). */
  level: (gameId: string) => Level;
  /** Her units as stored (for a Verifica's pass, or a parent's set back). */
  myStep: MyStep;
}

export async function getPositions(pack: LessonPack, now = Date.now()): Promise<Positions> {
  const [{ school }, levels, steps] = await Promise.all([
    getClassSchool(settingsRepo, now),
    settingsRepo.get('gameLevels'),
    settingsRepo.get('gameSteps'),
  ]);
  const classPos = classPosition(pack, school);
  const myStep = await getMyStep(pack, classPos, settingsRepo, now);
  const mine: CurriculumPosition = {
    stageId: stepOfUnits(pack, myStep.units),
    setBy: myStep.setBy === 'parent' ? 'parent' : 'auto',
    ts: myStep.since,
  };
  const order = (p: CurriculumPosition) =>
    pack.curriculum.find((s) => s.id === p.stageId)?.order ?? Number.NEGATIVE_INFINITY;
  const game = (g: GameKind) => (g.byEar && order(classPos) > order(mine) ? classPos : mine);
  return {
    classPos,
    mine,
    play: mine,
    game,
    since: (g) => Math.max(levels[g.id]?.since ?? 0, game(g).ts),
    level: (id) => gameLevel(levels, id, steps[id] !== undefined),
    myStep,
  };
}
