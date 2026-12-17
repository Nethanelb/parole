/**
 * Where she is in the curriculum, and which words that makes current, preview or review.
 * `SessionPack` mirrors the part of content's `LessonPack` that core needs, so a full pack
 * can be passed straight in (core can't import content).
 */
import { wordWeight } from './adaptive';
import type { Progress } from './progress';

export interface PackWord {
  id: string;
  /** Curriculum stage id where the word becomes readable; null if no stage fits. */
  stage: string | null;
  source: 'base' | 'notebook';
}

export interface PackStage {
  id: string;
  order: number;
}

export interface SessionPack {
  words: readonly PackWord[];
  curriculum: readonly PackStage[];
}

export interface CurriculumPosition {
  stageId: string;
  setBy: 'parent' | 'notebook' | 'auto';
  ts: number;
}

/** How many stages after the current one feed preview words. */
export const PREVIEW_STAGES = 2;

const NO_HARD: ReadonlySet<string> = new Set();

/** The stage order of each stage id. */
function stageOrders(pack: SessionPack): Map<string, number> {
  return new Map(pack.curriculum.map((s) => [s.id, s.order]));
}

/** The order of the current stage; unknown stage ids count as before the first stage. */
function currentOrder(pack: SessionPack, pos: CurriculumPosition): number {
  return stageOrders(pack).get(pos.stageId) ?? Number.NEGATIVE_INFINITY;
}

/** Words at the current stage, plus every notebook word (whatever its stage). */
export function currentWords(pack: SessionPack, pos: CurriculumPosition): PackWord[] {
  return pack.words.filter((w) => w.source === 'notebook' || w.stage === pos.stageId);
}

/** The ids of the next `PREVIEW_STAGES` stages after hers. */
function previewStageIds(pack: SessionPack, pos: CurriculumPosition): Set<string> {
  const cur = currentOrder(pack, pos);
  return new Set(
    pack.curriculum
      .filter((s) => s.order > cur)
      .sort((a, b) => a.order - b.order)
      .slice(0, PREVIEW_STAGES)
      .map((s) => s.id),
  );
}

/** Words from the next `PREVIEW_STAGES` stages (notebook words are current, never preview). */
export function previewWords(pack: SessionPack, pos: CurriculumPosition): PackWord[] {
  return previewItems(
    pack.words.filter((w) => w.source !== 'notebook'),
    pack,
    pos,
  );
}

/** Items (e.g. a custom game's letters) whose stage is one of the next `PREVIEW_STAGES` stages. */
export function previewItems<T extends PackWord>(
  items: readonly T[],
  pack: SessionPack,
  pos: CurriculumPosition,
): T[] {
  const next = previewStageIds(pack, pos);
  return items.filter((w) => w.stage !== null && next.has(w.stage));
}

/**
 * Items she can play at her stage: those with no stage (e.g. the letters b d p q) and those whose
 * stage is at or before hers (e.g. sentences she can read). Items with an unknown stage are left out.
 */
export function reachedItems<T extends PackWord>(
  items: readonly T[],
  pack: SessionPack,
  pos: CurriculumPosition,
): T[] {
  const orders = stageOrders(pack);
  const cur = currentOrder(pack, pos);
  return items.filter((w) => {
    if (w.stage === null) return true;
    const order = orders.get(w.stage);
    return order !== undefined && order <= cur;
  });
}

/** Words from stages before the current one (base words only). */
export function earlierWords(pack: SessionPack, pos: CurriculumPosition): PackWord[] {
  const orders = stageOrders(pack);
  const cur = currentOrder(pack, pos);
  return pack.words.filter((w) => {
    if (w.source === 'notebook' || w.stage === null) return false;
    const order = orders.get(w.stage);
    return order !== undefined && order < cur;
  });
}

export interface ReviewWord {
  word: PackWord;
  weight: number;
}

/**
 * Earlier words that are hard, have errors or are right but slow, heaviest first (ties by id), with their `wordWeight`.
 * `hard` holds the ids of words she misspelled in her notebook.
 */
export function reviewWords(
  pack: SessionPack,
  pos: CurriculumPosition,
  progress: Progress,
  hard: ReadonlySet<string> = NO_HARD,
): ReviewWord[] {
  return (
    earlierWords(pack, pos)
      // S21: items right but still slow keep a place too (never retired).
      .filter((w) => hard.has(w.id) || (progress.words[w.id]?.ko ?? 0) > 0 || !!progress.slow[w.id])
      .map((word) => ({
        word,
        weight: wordWeight({ id: word.id, hard: hard.has(word.id) }, progress),
      }))
      .sort((a, b) => b.weight - a.weight || (a.word.id < b.word.id ? -1 : 1))
  );
}
