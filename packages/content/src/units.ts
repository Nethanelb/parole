/**
 * Units in content (S20): the default stages built from `units.json` + `curriculum.json`, the
 * units a word needs, and her class's pack (`classPack`): the base pack with her class's steps
 * as its curriculum and every word and sentence staged on them.
 */
import {
  type ClassStep,
  classSteps,
  type LanguageCode,
  type SchoolUnits,
  type UnitDef,
} from '@parole/core';
import type {
  CurriculumFileStage,
  CurriculumStage,
  LessonPack,
  Unit,
  UnitFile,
  Word,
} from './schema';
import { computeStage, STAGE_KEYS } from './stage';

/**
 * The pack's curriculum and units from the two files: each stage's letters and patterns are
 * its units' keys; each unit learns its default stage. Units no stage lists are left out
 * (`validatePack` reports them through `unitsWithoutStage`).
 */
export function buildCurriculum(
  stages: readonly CurriculumFileStage[],
  unitFiles: readonly UnitFile[],
): { curriculum: CurriculumStage[]; units: Unit[] } {
  const byId = new Map(unitFiles.map((u) => [u.id, u]));
  const stageOf = new Map<string, string>();
  const curriculum = stages.map((st) => {
    const own = st.units.flatMap((id) => byId.get(id) ?? []);
    for (const u of own) if (!stageOf.has(u.id)) stageOf.set(u.id, st.id);
    return {
      ...st,
      letters: own.flatMap((u) => u.letters),
      patterns: own.flatMap((u) => u.patterns),
    };
  });
  const units = unitFiles
    .filter((u) => stageOf.has(u.id))
    .map((u) => ({ ...u, stage: stageOf.get(u.id) as string }))
    .sort((a, b) => a.defaultOrder - b.defaultOrder);
  return { curriculum, units };
}

/** Units in `units.json` that no stage of `curriculum.json` lists. */
export function unitsWithoutStage(
  stages: readonly CurriculumFileStage[],
  unitFiles: readonly UnitFile[],
): string[] {
  const listed = new Set(stages.flatMap((s) => s.units));
  return unitFiles.filter((u) => !listed.has(u.id)).map((u) => u.id);
}

/** Core's view of the pack's units (id, prerequisites, default order, default stage). */
export function unitDefs(pack: Pick<LessonPack, 'units'>): UnitDef[] {
  return pack.units.map(({ id, requires, defaultOrder, stage }) => ({
    id,
    requires,
    defaultOrder,
    stage,
  }));
}

/** Key (letter or pattern) → the unit that teaches it. */
function keyUnits(units: readonly Unit[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const u of units) for (const k of [...u.letters, ...u.patterns]) map.set(k, u.id);
  return map;
}

/**
 * Every unit the word (or sentence) needs, in default order. Keys no unit teaches are left
 * out (such a word has no stage: see `untaughtKeys`).
 */
export function computeUnits(
  word: { text: string },
  units: readonly Unit[],
  lang: LanguageCode = 'it',
): string[] {
  const byKey = keyUnits(units);
  const need = new Set<string>();
  for (const token of word.text.split(/[^\p{L}]+/u)) {
    for (const key of STAGE_KEYS[lang](token)) {
      const unit = byKey.get(key);
      if (unit) need.add(unit);
    }
  }
  return units.filter((u) => need.has(u.id)).map((u) => u.id);
}

/** A class step as a curriculum stage: its units' keys and labels. */
function stepStage(
  step: ClassStep,
  units: ReadonlyMap<string, Unit>,
  base: ReadonlyMap<string, CurriculumStage>,
): CurriculumStage {
  const own = step.units.flatMap((id) => units.get(id) ?? []);
  const whole = step.stage ? base.get(step.stage) : undefined;
  return {
    ...(whole ?? {}),
    id: step.id,
    order: step.order,
    units: step.units,
    label: whole?.label ?? own.map((u) => u.label).join(' · '),
    letters: own.flatMap((u) => u.letters),
    patterns: own.flatMap((u) => u.patterns),
  };
}

/**
 * Her class's pack: the curriculum becomes her class's steps (core's `classSteps`) and every
 * word and sentence is staged on them, so core's pools, checks and the games follow her
 * class's order. On the default order it equals the base pack.
 */
export function classPack(pack: LessonPack, school: SchoolUnits): LessonPack {
  const steps = classSteps(unitDefs(pack), school);
  const units = new Map(pack.units.map((u) => [u.id, u]));
  const base = new Map(pack.curriculum.map((s) => [s.id, s]));
  const curriculum = steps.map((s) => stepStage(s, units, base));
  const lang = pack.language.code;
  const restage = <T extends { text: string; stage: string | null }>(item: T): T => {
    const stage = computeStage(item, curriculum, lang);
    return stage === item.stage ? item : { ...item, stage };
  };
  return {
    ...pack,
    curriculum,
    words: pack.words.map((w: Word) => restage(w)),
    sentences: pack.sentences.map(restage),
  };
}

/**
 * Each unit's items, for core's `masteredUnits` (S21): its letters' sound items (`sound:m`) and
 * the words whose newest unit it is (the last one they need in `order`, by default the units'
 * default order; pass her class's order to follow it). A word counts for one unit only, so
 * "mano" shows N is known, not the vowels again.
 */
export function unitItems(
  pack: Pick<LessonPack, 'units'>,
  words: readonly Pick<Word, 'id' | 'text'>[],
  order: readonly string[] = pack.units.map((u) => u.id),
): Map<string, string[]> {
  const rank = new Map(order.map((id, i) => [id, i]));
  const out = new Map<string, string[]>(
    pack.units.map((u) => [u.id, u.letters.map((l) => `sound:${l}`)]),
  );
  for (const w of words) {
    const newest = computeUnits(w, pack.units)
      .filter((id) => rank.has(id))
      .sort((a, b) => (rank.get(a) as number) - (rank.get(b) as number))
      .at(-1);
    if (newest) out.get(newest)?.push(w.id);
  }
  return out;
}

/**
 * The units an item needs (S22, for the plan's preview limit): a pack word or sentence by its
 * text; a custom item (`sound:m`, `see:b`, `build:ma`…) by the text after its `:`, where a single
 * letter is the unit that teaches it. Unknown ids need nothing known (`[]`).
 */
export function itemUnitsOf(
  pack: Pick<LessonPack, 'units' | 'words' | 'sentences' | 'language'>,
): (itemId: string) => string[] {
  const lang = pack.language.code;
  const texts = new Map<string, string>([
    ...pack.words.map((w): [string, string] => [w.id, w.text]),
    ...pack.sentences.map((s): [string, string] => [s.id, s.text]),
  ]);
  const cache = new Map<string, string[]>();
  return (itemId) => {
    const hit = cache.get(itemId);
    if (hit) return hit;
    const colon = itemId.indexOf(':');
    let units: string[] = [];
    if (colon >= 0) {
      const text = itemId.slice(colon + 1);
      const letter = [...text].length === 1 ? text.toLowerCase() : undefined;
      units = letter
        ? pack.units.filter((u) => u.letters.includes(letter)).map((u) => u.id)
        : computeUnits({ text }, pack.units, lang);
    } else {
      const text = texts.get(itemId);
      if (text !== undefined) units = computeUnits({ text }, pack.units, lang);
    }
    cache.set(itemId, units);
    return units;
  };
}

/**
 * The letters an item teaches (S23), lower case: the letters of its units that it spells
 * (C and G hard are one unit, but "cane" teaches C only). Any item id `itemUnitsOf` reads.
 */
export function itemLettersOf(
  pack: Pick<LessonPack, 'units' | 'words' | 'sentences' | 'language'>,
): (itemId: string) => string[] {
  const unitsOf = itemUnitsOf(pack);
  const letters = new Map(pack.units.map((u) => [u.id, u.letters]));
  const texts = new Map(pack.words.map((w) => [w.id, w.text]));
  return (itemId) => {
    const colon = itemId.indexOf(':');
    const text = (colon >= 0 ? itemId.slice(colon + 1) : (texts.get(itemId) ?? '')).toLowerCase();
    const spelt = new Set(Array.from(text));
    const out = unitsOf(itemId).flatMap((u) => letters.get(u) ?? []);
    return [...new Set(out.filter((l) => spelt.has(l)))];
  };
}
