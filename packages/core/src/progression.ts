/**
 * Progression: learn → play → check → move on (parents' model, S18b).
 *
 * - **Levels**: each item has a level from her results (like `letterSoundSpeed`): 1 while new or
 *   shaky, 2 after 2 right answers, 3 after 4. A recent miss drops one level. Games make a round
 *   harder at a higher level (more choices, lower case…).
 * - **Her step**: the stage she plays at is the later of the class stage (set by the parents, a
 *   floor) and the step she unlocked by passing checks.
 * - **Check** ("Sfida"): once most of a game's items at her step are mastered, the next session of
 *   that game is a short check; passing it unlocks the next step.
 */
import type { CurriculumPosition, PackWord, SessionPack } from './curriculum';
import { isMasteredStrict } from './mastery';
import type { Progress } from './progress';
import { type Rng, shuffle } from './rng';
import { easiest, isMastered, masteredShare, type PlannedRound, pickSureWins } from './session';
import { SOUND_FAST_OK, SOUND_MID_OK } from './speed';
import type { AttemptRole, GameId } from './types';

export type Level = 1 | 2 | 3;

/** Right answers for level 2 and level 3: the same steps as the letter-sound speed. */
export const LEVEL_2_OK = SOUND_MID_OK;
export const LEVEL_3_OK = SOUND_FAST_OK;
/** From this level a word or letter can come back in lower case (when capitals are the default). */
export const LOWER_CASE_LEVEL: Level = 3;

/** Rule: 1 (new) → 2 (2 right) → 3 (4 right); a recent miss drops one level. */
export function itemLevel(progress: Progress, id: string): Level {
  const w = progress.words[id];
  if (!w) return 1;
  const base: Level = w.ok >= LEVEL_3_OK ? 3 : w.ok >= LEVEL_2_OK ? 2 : 1;
  return w.koRecent > 0 ? (Math.max(1, base - 1) as Level) : base;
}

/** Average level of the items she has played (scored at least once); undefined if none. */
export function averageLevel(progress: Progress, ids: readonly string[]): number | undefined {
  const played = ids.filter((id) => (progress.words[id]?.appearances ?? 0) > 0);
  if (played.length === 0) return undefined;
  return played.reduce((sum, id) => sum + itemLevel(progress, id), 0) / played.length;
}

/** The stage after `stageId` in curriculum order; undefined after the last one. */
export function nextStageId(pack: SessionPack, stageId: string): string | undefined {
  const sorted = pack.curriculum.slice().sort((a, b) => a.order - b.order);
  const i = sorted.findIndex((s) => s.id === stageId);
  return i >= 0 ? sorted[i + 1]?.id : undefined;
}

/**
 * Rule: she plays at the later of the class stage (`classPos`, a floor) and the step she
 * unlocked by passing checks (`unlocked`), but at most `maxAhead` steps past the class (S22: the
 * app passes `MAX_STEPS_AHEAD`). An unknown `unlocked` id is ignored.
 */
export function playPosition(
  pack: SessionPack,
  classPos: CurriculumPosition,
  unlocked: string | undefined,
  maxAhead = Number.POSITIVE_INFINITY,
): CurriculumPosition {
  if (!unlocked) return classPos;
  const sorted = pack.curriculum.slice().sort((a, b) => a.order - b.order);
  const mine = sorted.findIndex((s) => s.id === unlocked);
  if (mine < 0) return classPos;
  const cls = sorted.findIndex((s) => s.id === classPos.stageId);
  if (mine <= cls) return classPos;
  const at = cls < 0 ? mine : Math.min(mine, cls + maxAhead);
  const stageId = sorted[at]?.id ?? unlocked;
  return stageId === classPos.stageId ? classPos : { stageId, setBy: 'auto', ts: classPos.ts };
}

/**
 * Rule (S22): a Sfida can move her on only when the plan allows it (gap 0) and the next step is
 * at most `maxAhead` steps past the class.
 */
export function canMoveOn(
  pack: SessionPack,
  classPos: CurriculumPosition,
  nextId: string | undefined,
  planAllows: boolean,
  maxAhead = Number.POSITIVE_INFINITY,
): boolean {
  if (!nextId || !planAllows) return false;
  const sorted = pack.curriculum.slice().sort((a, b) => a.order - b.order);
  const next = sorted.findIndex((s) => s.id === nextId);
  const cls = sorted.findIndex((s) => s.id === classPos.stageId);
  return next >= 0 && (cls < 0 || next - cls <= maxAhead);
}

/** The items of one step: those taught at `stageId` (notebook words are never a step's). */
export function stepItems<T extends PackWord>(items: readonly T[], stageId: string): T[] {
  return items.filter((w) => w.source !== 'notebook' && w.stage === stageId);
}

/** A check is offered when at least this share of the game's step items is mastered… */
export const CHECK_READY_SHARE = 0.8;
/** …and the step has at least this many items for the game. */
export const CHECK_MIN_ITEMS = 3;
/** Scored rounds in a check. */
export const CHECK_LENGTH = 5;
/** From this level a check round hides the item's picture, so only reading gets it right. */
export const CHECK_NO_PICTURE_LEVEL: Level = 2;
/** First-try misses allowed to pass a check. */
export const CHECK_MAX_MISSES = 1;

/**
 * Rule: a check is ready when ≥ 80% of the game's items at her step are mastered (≥ 3 items).
 * Mastered = strict mastery with successes from any game (S21): several days, not one session.
 */
export function checkReady(progress: Progress, items: readonly PackWord[]): boolean {
  return items.length >= CHECK_MIN_ITEMS && masteredShare(progress, items) >= CHECK_READY_SHARE;
}

/** How far a game's step is towards its check: `needed` mastered items make it ready. */
export interface StepProgress {
  mastered: number;
  total: number;
  /** Mastered items that make the check ready (≥ 80% of `total`). */
  needed: number;
  ready: boolean;
}

/**
 * Progress towards the check of one game's step (the same rule as `checkReady`), for the
 * progress bars. Undefined when the step has too few items to ever have a check.
 */
export function stepProgress(
  progress: Progress,
  items: readonly PackWord[],
): StepProgress | undefined {
  if (items.length < CHECK_MIN_ITEMS) return undefined;
  const mastered = items.filter((w) => isMasteredStrict(progress, w.id, 'any')).length;
  const needed = Math.ceil(items.length * CHECK_READY_SHARE - 1e-9);
  return { mastered, total: items.length, needed, ready: checkReady(progress, items) };
}

/**
 * Rule: a check is `CHECK_LENGTH` rounds of the step's items, role `check`: a sure win first
 * (a mastered item), then every other item (least practised first) before any comes back, never
 * the same item twice in a row. No meet and no preview rounds. Games show check rounds at
 * level ≥ 2 without their picture (`CHECK_NO_PICTURE_LEVEL`).
 */
export function buildCheck(
  items: readonly PackWord[],
  progress: Progress,
  rng: Rng,
  gameId: GameId,
): PlannedRound[] {
  if (items.length === 0) return [];
  const mastered = items.filter((w) => isMastered(progress, w.id));
  const [first] = pickSureWins(mastered, easiest(items, progress), rng, 1);
  const ids: string[] = first ? [first] : [];
  // The first bag leaves out the sure win and starts with the items she has practised least
  // (S18c: so a pass means reading, not drilled answers); later bags hold every item.
  const played = (id: string) => progress.words[id]?.appearances ?? 0;
  let bag = shuffle(
    rng,
    items.map((w) => w.id).filter((id) => id !== first),
  ).sort((x, y) => played(x) - played(y));
  while (ids.length < CHECK_LENGTH) {
    if (bag.length === 0)
      bag = shuffle(
        rng,
        items.map((w) => w.id),
      );
    const i = Math.max(
      0,
      bag.findIndex((id) => id !== ids.at(-1)),
    );
    ids.push(bag.splice(i, 1)[0] as string);
  }
  return ids.map((itemId) => ({ itemId, role: 'check', gameId }));
}

/** Rule: passed with at most `CHECK_MAX_MISSES` first-try misses over at least `CHECK_MIN_ITEMS` rounds. */
export function checkPassed(firstTries: readonly boolean[]): boolean {
  return (
    firstTries.length >= CHECK_MIN_ITEMS &&
    firstTries.filter((ok) => !ok).length <= CHECK_MAX_MISSES
  );
}

/** Rule (S18c): a check round at level ≥ 2 hides the picture, so only reading gets it right. */
export function hidePicture(role: AttemptRole | undefined, level: Level): boolean {
  return role === 'check' && level >= CHECK_NO_PICTURE_LEVEL;
}

/**
 * How many steps before `pos` an item's stage is (0 for her step, later stages, no stage or an
 * unknown one).
 */
export function stepsBehind(
  pack: SessionPack,
  stage: string | null | undefined,
  pos: CurriculumPosition,
): number {
  if (!stage) return 0;
  const sorted = pack.curriculum.slice().sort((a, b) => a.order - b.order);
  const item = sorted.findIndex((s) => s.id === stage);
  const mine = sorted.findIndex((s) => s.id === pos.stageId);
  return item >= 0 && mine >= 0 ? Math.max(0, mine - item) : 0;
}

/**
 * Rule (S22d): a round's level. Her level for the item (`itemLevel`); a review or current round
 * of an item from an earlier step (custom games call those `current`), with no recent miss, plays
 * one level higher per step behind (up to 3), so earlier material gets harder as she moves on.
 * Sure wins, meets, previews and checks keep her own level. S22g: `floor` (the game's level from
 * its passed Sfide) raises every round but meets and previews to at least that level. `easier`
 * (slow pace or a paused game) takes one level off. Never below 1.
 */
export function roundLevel(
  progress: Progress,
  itemId: string,
  opts: { role?: AttemptRole; behind?: number; easier?: boolean; floor?: Level } = {},
): Level {
  let level: number = itemLevel(progress, itemId);
  const recentMiss = (progress.words[itemId]?.koRecent ?? 0) > 0;
  const again = opts.role === 'review' || opts.role === 'current';
  if (again && !recentMiss) level += opts.behind ?? 0;
  const fresh = opts.role === 'meet' || opts.role === 'preview';
  if (opts.floor && !fresh) level = Math.max(level, opts.floor);
  level = Math.min(3, level);
  if (opts.easier) level -= 1;
  return Math.max(1, level) as Level;
}
