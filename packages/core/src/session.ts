/**
 * The session builder: the learning rules in code (docs/PLAN.md, "Product rules for learning").
 * A session is `length` (6) scored rounds: a sure win first and last, and in between a mix
 * of current, review and preview words. A new preview word also gets a "meet" round (nothing
 * to get wrong) before its first game; meet rounds come on top of `length`.
 */
import { isMastered, itemNeed, type NeedOptions, wordWeight } from './adaptive';
import { isMasteredStrict } from './mastery';
import { dueItems } from './review';

export { isMastered, MASTERED_OK } from './adaptive';

import {
  type CurriculumPosition,
  currentWords,
  earlierWords,
  type PackWord,
  previewItems,
  previewWords,
  reachedItems,
  reviewWords,
  type SessionPack,
} from './curriculum';
import { varietyFactor } from './memorising';
import type { Progress } from './progress';
import { type Rng, randomInt, shuffle, weightedPick } from './rng';
import type { AttemptRole, GameId, SkillId } from './types';

/**
 * Where a game's items come from: pack words (the default), or items the game makes itself
 * (`custom`, e.g. the letters b d p q), which have no curriculum stage.
 */
export type ItemsFrom = 'words' | 'custom';

/** What the session builder needs to know about a game; the games themselves live in the app. */
export interface GameDef {
  id: GameId;
  /**
   * The words this game can play with (e.g. only words with a double letter). For
   * `itemsFrom: 'custom'` it ignores the words and returns the game's own items. `pack` is the
   * pack being played (her class's steps as its curriculum), so own items can be staged on it.
   */
  eligible(items: readonly PackWord[], pack: SessionPack): PackWord[];
  /** Easy enough (listening, picture choice) for preview words. */
  allowsPreview: boolean;
  /** Default `words`. */
  itemsFrom?: ItemsFrom;
  /** Scored rounds per session, for `custom` games only (default: the session's `length`). */
  sessionLength?: number;
  /** What the game practises: her time is compared with her usual time at this skill. */
  skill?: SkillId;
  /**
   * Other item ids that teach the same thing (Il treno: `build:pa` and `read:pa` are both
   * "pa"). Meeting or answering one counts for all of them (`hasMet`).
   */
  sameAs?: SameAs;
  /**
   * Two items that must not come in back-to-back rounds (b d p q: mirror letters are kept
   * apart in time, S23). Custom games only.
   */
  apart?: (a: string, b: string) => boolean;
}

/** Item ids that teach the same thing as `id` (not including it). */
export type SameAs = (id: string) => readonly string[];

/**
 * An item a `custom` game makes. Items of different `kind`s alternate in the session
 * (e.g. b d p q alternates "see" and "hear" rounds).
 */
export interface CustomItem extends PackWord {
  kind?: string;
}

/** Shares of the middle (non-sure-win) scored rounds; they don't have to add up to 1. */
export interface SessionMix {
  current: number;
  review: number;
  preview: number;
}

export type MixRole = keyof SessionMix;

export const DEFAULT_MIX: SessionMix = { current: 0.5, review: 0.3, preview: 0.2 };
export const DEFAULT_LENGTH = 6;

export interface PlannedRound {
  itemId: string;
  role: AttemptRole;
  /**
   * `meet` for meet rounds, else the game the session was built for. Undefined when no game
   * was given: the runner picks one, and must pick an easy one (`allowsPreview`) for `preview`.
   */
  gameId?: GameId;
  /** A contrast round (S23) of this voicing pair ("B/P"): the game plays its contrast pair. */
  contrast?: string;
}

/** At most one contrast round per this many scored rounds (1 contrast : ≥ 3 known, S23). */
export const CONTRAST_EVERY = 4;

/**
 * What the learning plan (S22, `plan.ts`) changes in a session. Without it a session follows
 * the S07–S21 rules alone.
 */
export interface SessionFocus {
  /**
   * Consolidating: the oldest unmastered unit's items. Word games draw the current share from
   * them (plus notebook words); custom games draw them `FOCUS_BOOST` times as often.
   */
  focus?: ReadonlySet<string>;
  /** Items preview may use (within the next units after the school frontier). */
  previewOk: (itemId: string) => boolean;
  /** New (never met) items in one session: preview meets and `meetNewCurrent` meets together. */
  newItems: number;
  /** Slowed pace: the preview share is halved, as after a session that went badly. */
  slow: boolean;
  /**
   * Unmet items that teach a letter held back this session (S23 `heldItems`): never met or
   * previewed (custom games, whose items are the letters themselves, leave them out), so no
   * session meets both letters of a pair as new.
   */
  held?: ReadonlySet<string>;
  /** Custom games draw these `FOCUS_BOOST` times as often (a flagged voicing pair's letters). */
  boost?: ReadonlySet<string>;
  /**
   * Contrast answers (S23): pack word id → its flagged voicing pair. Word games put up to
   * `floor(length / CONTRAST_EVERY)` of them in the middle rounds, marked `contrast`.
   */
  contrast?: ReadonlyMap<string, string>;
  /**
   * Variety (S26d, `memorising.ts`): items of this game's last sessions, drawn `VARIETY_FACTOR`
   * times as often and kept out of the sure wins when others will do, so the pool rotates.
   * Hard words and focus or boosted items are exempt: they are meant to come back.
   */
  recent?: ReadonlySet<string>;
}

/** Custom games draw the consolidated unit's items this many times as often. */
export const FOCUS_BOOST = 2;

export interface SessionInput {
  pack: SessionPack;
  progress: Progress;
  position: CurriculumPosition;
  mix?: SessionMix;
  length?: number;
  /** Build the session for one game; without it the runner picks a game per round. */
  game?: GameDef;
  rng: Rng;
  lastSessionStruggled: boolean;
  /** Ids of words she misspelled in her notebook. */
  hard?: ReadonlySet<string>;
  /** Meet new current items before their first round (`meetNewCurrent`); the app turns it on. */
  meetNew?: boolean;
  /** Now (epoch ms), for days unseen in `itemNeed` and due items; default her last answer. */
  now?: number;
  /** IANA time zone for due days (default: the device's). */
  timeZone?: string;
  /** The learning plan's say (S22): focus, preview limits, new items, pace. */
  focus?: SessionFocus;
}

const NO_HARD: ReadonlySet<string> = new Set();
const ROLES: readonly MixRole[] = ['current', 'review', 'preview'];

/**
 * Rule (S19b): an item is new only if she has never met it **and** never answered it, under
 * its own id or one that teaches the same thing (`sameAs`). Before, a word she had already
 * played in a game (without its meet card) was shown as "Una parola nuova!" later.
 */
export function hasMet(progress: Progress, id: string, sameAs?: SameAs): boolean {
  return [id, ...(sameAs?.(id) ?? [])].some((i) => {
    const w = progress.words[i];
    return !!w && (w.meets > 0 || w.appearances > 0);
  });
}

/**
 * Share of `items` she has mastered, 0 to 1 (0 with no items). Strict mastery with successes from
 * any game (S21: the rule of the Sfida), so it moves over days, not within one session.
 */
export function masteredShare(progress: Progress, items: readonly PackWord[]): number {
  if (items.length === 0) return 0;
  return items.filter((w) => isMasteredStrict(progress, w.id, 'any')).length / items.length;
}

/** From this share of her step mastered, the preview share grows. */
export const PREVIEW_BOOST_SHARE = 0.6;

/**
 * Rule: once ≥ 60% of her step is mastered, a quarter of the current share moves to preview,
 * so mastered items make room for new ones.
 */
export function growPreview(mix: SessionMix, stepMastered: number): SessionMix {
  if (stepMastered < PREVIEW_BOOST_SHARE) return { ...mix };
  const moved = mix.current / 4;
  return { ...mix, current: mix.current - moved, preview: mix.preview + moved };
}

/** New items met in one session through `meetNewCurrent`, at most. */
export const MAX_NEW_MEETS = 2;

/**
 * Rule (learn): a current item she has never met (e.g. the letters of a step she just unlocked)
 * gets a meet round right before its first round, up to `MAX_NEW_MEETS` per session. Never
 * right after a preview or meet round (never 2 in a row), never before the first round.
 * `canMeet` says which items have a meet card.
 */
export function meetNewCurrent(
  plan: readonly PlannedRound[],
  progress: Progress,
  canMeet: (itemId: string) => boolean,
  sameAs?: SameAs,
  max = MAX_NEW_MEETS,
): PlannedRound[] {
  const out: PlannedRound[] = [];
  let added = 0;
  for (const round of plan) {
    const prev = out.at(-1);
    if (
      added < max &&
      round.role === 'current' &&
      prev &&
      prev.role !== 'meet' &&
      prev.role !== 'preview' &&
      !hasMet(progress, round.itemId, sameAs) &&
      !out.some((r) => r.itemId === round.itemId || sameAs?.(r.itemId).includes(round.itemId)) &&
      canMeet(round.itemId)
    ) {
      out.push({ itemId: round.itemId, role: 'meet', gameId: 'meet' });
      added += 1;
    }
    out.push(round);
  }
  return out;
}

/** Rule: if the last session went badly, half the preview share goes to current. */
export function effectiveMix(mix: SessionMix, lastSessionStruggled: boolean): SessionMix {
  if (!lastSessionStruggled) return { ...mix };
  return { ...mix, current: mix.current + mix.preview / 2, preview: mix.preview / 2 };
}

/**
 * Rule: split `total` rounds by the mix, each role within 1 of its exact share. Leftover rounds
 * after rounding down go to roles at random, in proportion to what was rounded off, so the
 * average over many sessions matches the mix. A role whose pool is empty gives its share to current.
 */
export function splitCounts(
  mix: SessionMix,
  total: number,
  available: Record<MixRole, number>,
  rng: Rng,
): Record<MixRole, number> {
  const share = { ...mix };
  for (const role of ['review', 'preview'] as const) {
    if (available[role] <= 0) {
      share.current += share[role];
      share[role] = 0;
    }
  }
  const sum = share.current + share.review + share.preview;
  const counts: Record<MixRole, number> = { current: 0, review: 0, preview: 0 };
  if (sum <= 0 || total <= 0) return { ...counts, current: Math.max(0, total) };
  const frac: Record<MixRole, number> = { current: 0, review: 0, preview: 0 };
  for (const role of ROLES) {
    const exact = (share[role] / sum) * total;
    counts[role] = Math.floor(exact);
    frac[role] = exact - counts[role];
  }
  let left = total - counts.current - counts.review - counts.preview;
  while (left > 0) {
    const open = ROLES.filter((r) => frac[r] > 1e-9);
    const role = open.length > 0 ? weightedPick(rng, open, (r) => frac[r]) : 'current';
    counts[role] += 1;
    frac[role] = 0;
    left -= 1;
  }
  return counts;
}

/** Easiest first: lowest `wordWeight`, then most first-try correct answers, then id. */
export function easiest(
  words: readonly PackWord[],
  progress: Progress,
  hard: ReadonlySet<string> = NO_HARD,
): PackWord[] {
  const weight = (w: PackWord) => wordWeight({ id: w.id, hard: hard.has(w.id) }, progress);
  const ok = (w: PackWord) => progress.words[w.id]?.ok ?? 0;
  return words
    .slice()
    .sort((a, b) => weight(a) - weight(b) || ok(b) - ok(a) || (a.id < b.id ? -1 : 1));
}

/**
 * Rule: the sure wins for the first and last round. Mastered words, at random; if there are
 * too few, the easiest of `fallback` (already ranked easiest first). Distinct ids.
 */
export function pickSureWins(
  mastered: readonly PackWord[],
  fallback: readonly PackWord[],
  rng: Rng,
  count = 2,
): string[] {
  const out: string[] = [];
  for (const w of [...shuffle(rng, mastered), ...fallback]) {
    if (out.length >= count) break;
    if (!out.includes(w.id)) out.push(w.id);
  }
  return out;
}

export interface PreviewPlan {
  /** Preview-class rounds in play order: every `meet` comes before its word's `preview`. */
  rounds: PlannedRound[];
  /** Distinct preview words. */
  words: string[];
}

/**
 * Rule: a preview word she hasn't met is planned as `meet`, then the same word as `preview`
 * (an easy game). Up to `budget` words. Meet rounds come on top of the scored rounds, but
 * every preview-class round needs its own gap among the `middle` rounds' other items, so
 * words that wouldn't fit are skipped. Met words cost 1 round. At most `maxNew` unmet words.
 */
export function planPreview(
  pool: readonly PackWord[],
  budget: number,
  middle: number,
  progress: Progress,
  rng: Rng,
  gameId?: GameId,
  maxNew = Number.POSITIVE_INFINITY,
): PreviewPlan {
  const meets: PlannedRound[] = [];
  const previews: PlannedRound[] = [];
  const words: string[] = [];
  for (const w of shuffle(rng, pool)) {
    if (words.length >= budget) break;
    const met = hasMet(progress, w.id);
    // Rule (S22): never more new words than the plan allows.
    if (!met && meets.length >= maxNew) continue;
    const rounds = meets.length + previews.length + (met ? 1 : 2);
    const gaps = middle - (words.length + 1) + 1;
    if (rounds > gaps) continue;
    if (!met) meets.push({ itemId: w.id, role: 'meet', gameId: 'meet' });
    previews.push(withGame({ itemId: w.id, role: 'preview' }, gameId));
    words.push(w.id);
  }
  return { rounds: [...meets, ...previews], words };
}

/**
 * Rule: no 2 `preview`/`meet` rounds in a row. Shuffles `others`, puts each preview-class
 * round in its own gap between them (order kept), and wraps the lot in the sure wins.
 * If there are too few gaps, whole preview words are dropped from the end.
 */
export function arrangeRounds(
  sureWins: readonly PlannedRound[],
  others: readonly PlannedRound[],
  previewSeq: readonly PlannedRound[],
  rng: Rng,
): PlannedRound[] {
  const seq = previewSeq.slice();
  const gaps = others.length + 1;
  while (seq.length > gaps) {
    const dropped = seq.pop() as PlannedRound;
    const meet = seq.findIndex((r) => r.role === 'meet' && r.itemId === dropped.itemId);
    if (meet >= 0) seq.splice(meet, 1);
  }
  const chosen = new Set(
    shuffle(
      rng,
      Array.from({ length: gaps }, (_, i) => i),
    ).slice(0, seq.length),
  );
  const middle: PlannedRound[] = [];
  const mixed = shuffle(rng, others);
  let next = 0;
  for (let g = 0; g < gaps; g++) {
    if (chosen.has(g)) middle.push(seq[next++] as PlannedRound);
    const other = mixed[g];
    if (other) middle.push(other);
  }
  const [first, last] = sureWins;
  return [...(first ? [first] : []), ...middle, ...(last ? [last] : [])];
}

function withGame(round: PlannedRound, gameId: GameId | undefined): PlannedRound {
  return gameId ? { ...round, gameId } : round;
}

/** Up to `n` distinct words from `pool`, drawn by `weightOf`, skipping ids in `used`. */
function drawWeighted(
  rng: Rng,
  pool: readonly PackWord[],
  n: number,
  used: Set<string>,
  weightOf: (w: PackWord) => number,
): PackWord[] {
  let left = pool.filter((w) => !used.has(w.id));
  const out: PackWord[] = [];
  while (out.length < n && left.length > 0) {
    const w = weightedPick(rng, left, weightOf);
    out.push(w);
    used.add(w.id);
    left = left.filter((x) => x.id !== w.id);
  }
  return out;
}

/**
 * Plans a session. Only words the game marks as eligible are used, and no word appears twice,
 * except a preview word's `meet` round and its `preview` round. Returns `length` scored rounds
 * plus the meet rounds; with a small pack the session can come out shorter.
 */
export function buildSession(input: SessionInput): PlannedRound[] {
  const { pack, progress, position, rng, game, focus } = input;
  const length = input.length ?? DEFAULT_LENGTH;
  const hard = input.hard ?? NO_HARD;
  const previewOk = focus?.previewOk ?? (() => true);
  const struggled = input.lastSessionStruggled || !!focus?.slow;
  const newItems = focus?.newItems ?? Number.POSITIVE_INFINITY;
  if (game?.itemsFrom === 'custom') {
    // Custom items with a stage (sentences, letters) wait until she reaches it; games that
    // allow preview can show one item of the next stages, after a meet round.
    const held = focus?.held;
    const items = game.eligible(pack.words, pack).filter((w) => !held?.has(w.id));
    const step = items.filter((w) => w.stage === position.stageId);
    const boost =
      focus?.boost?.size || focus?.focus
        ? new Set([...(focus?.focus ?? []), ...(focus?.boost ?? [])])
        : undefined;
    const plan = buildCustomSession(reachedItems(items, pack, position), {
      length: game.sessionLength ?? length,
      progress,
      rng,
      gameId: game.id,
      preview:
        game.allowsPreview && newItems > 0
          ? previewItems(items, pack, position).filter((w) => previewOk(w.id))
          : [],
      mix: growPreview(
        effectiveMix(input.mix ?? DEFAULT_MIX, struggled),
        masteredShare(progress, step),
      ),
      stageOrder: (id) => pack.curriculum.find((s) => s.id === id)?.order ?? 0,
      need: { skill: game.skill, now: input.now },
      sameAs: game.sameAs,
      focus: boost,
      apart: game.apart,
      recent: focus?.recent,
    });
    // Only games that preview have meet cards for their items.
    if (!(input.meetNew && game.allowsPreview)) return plan;
    const previewMeets = plan.filter((r) => r.role === 'meet').length;
    return meetNewCurrent(
      plan,
      progress,
      () => true,
      game.sameAs,
      Math.min(MAX_NEW_MEETS, newItems - previewMeets),
    );
  }
  const gameId = game?.id;
  // Rule (S18c): current and review items are drawn by need (errors, tries, speed, days unseen).
  const needOpts: NeedOptions = { skill: game?.skill, now: input.now };
  // Rule (S26d): items she just played come back less, except the ones she is meant to repeat
  // (hard words, the Verifica's misses among them, and the unit being consolidated).
  const recent = focus?.recent;
  const repeatOk = (id: string) => hard.has(id) || !!focus?.focus?.has(id);
  const weight = (w: PackWord) =>
    itemNeed({ id: w.id, hard: hard.has(w.id) }, progress, needOpts) *
    (repeatOk(w.id) ? 1 : varietyFactor(recent, w.id));

  const eligibleIds = new Set(
    (game ? game.eligible(pack.words, pack) : pack.words).map((w) => w.id),
  );
  const ok = (w: PackWord) => eligibleIds.has(w.id);
  // Rule (S23): an item that would meet a held-back letter is never met or previewed. Word games
  // can still play it (most words hold several letters: keeping them out emptied sessions).
  const held = focus?.held;
  const notHeld = (w: PackWord) => !held?.has(w.id);
  // Rule (S22): consolidating, the current share is the oldest unmastered unit (plus notebook
  // words); a game with none of its items plays the usual current words.
  const focusWords = focus?.focus
    ? pack.words.filter((w) => ok(w) && (focus.focus?.has(w.id) || w.source === 'notebook'))
    : [];
  const current = focusWords.some((w) => w.source !== 'notebook')
    ? focusWords
    : currentWords(pack, position).filter(ok);
  const currentIds = new Set(current.map((w) => w.id));
  const notCurrent = (w: PackWord) => !currentIds.has(w.id);
  const preview =
    (game && !game.allowsPreview) || newItems <= 0
      ? []
      : previewWords(pack, position)
          .filter(ok)
          .filter(notCurrent)
          .filter(notHeld)
          .filter((w) => previewOk(w.id));
  const previewIds = new Set(preview.map((w) => w.id));
  const review = reviewWords(pack, position, progress, hard)
    .map((r) => r.word)
    .filter(ok)
    .filter(notCurrent);
  const earlier = earlierWords(pack, position).filter(ok).filter(notCurrent);
  // Rule (S22d): earlier steps keep coming back, words she always got right too (drawn by need,
  // so the ones unseen longest come first), not only missed, slow or due ones.
  const reviewIds = new Set(review.map((w) => w.id));
  review.push(
    ...earlier.filter((w) => !reviewIds.has(w.id) && (progress.words[w.id]?.appearances ?? 0) > 0),
  );
  // Rule (S21): the review share takes due items first (most overdue first), then by need.
  const due = dueItems(
    progress,
    earlier.map((w) => w.id),
    input.now ?? progress.lastTs,
    input.timeZone,
  ).flatMap((id) => earlier.find((w) => w.id === id) ?? []);
  const dueIds = new Set(due.map((w) => w.id));
  const reviewPool = [...due, ...review.filter((w) => !dueIds.has(w.id))];

  // Sure wins: mastered words anywhere, else the easiest current or earlier word.
  const mastered = pack.words.filter((w) => ok(w) && isMastered(progress, w.id));
  const fallback = [...easiest(current, progress, hard), ...easiest(earlier, progress, hard)];
  // Rule (S26d): mastered sure wins she didn't just play come first, then the other mastered.
  const fresh = (w: PackWord) => !recent?.has(w.id);
  const sureFallback = fallback.filter((w) => !previewIds.has(w.id));
  const sureIds = pickSureWins(
    mastered.filter(fresh),
    [
      ...shuffle(
        rng,
        mastered.filter((w) => !fresh(w)),
      ),
      ...sureFallback,
    ],
    rng,
    Math.min(2, length),
  );
  const used = new Set(sureIds);
  const sureWins = sureIds.map((itemId) => withGame({ itemId, role: 'surewin' }, gameId));

  // The middle rounds, split by the mix.
  const middle = Math.max(0, length - sureWins.length);
  const free = (ws: readonly PackWord[]) => ws.filter((w) => !used.has(w.id));
  const step = current.filter((w) => w.source !== 'notebook');
  const counts = splitCounts(
    growPreview(effectiveMix(input.mix ?? DEFAULT_MIX, struggled), masteredShare(progress, step)),
    middle,
    {
      current: free(current).length,
      review: free(reviewPool).length,
      preview: free(preview).length,
    },
    rng,
  );

  const plan = planPreview(free(preview), counts.preview, middle, progress, rng, gameId, newItems);
  for (const id of plan.words) used.add(id);
  // Preview words that didn't fit go to current.
  const currentN = counts.current + counts.preview - plan.words.length;
  const reviewN = counts.review;

  const pickedCurrent = drawWeighted(rng, current, currentN, used, weight);
  const pickedReview = free(due).slice(0, reviewN);
  for (const w of pickedReview) used.add(w.id);
  pickedReview.push(...drawWeighted(rng, review, reviewN - pickedReview.length, used, weight));
  // Short pools: current tops up from review and earlier words, review from current.
  const shortCurrent = currentN - pickedCurrent.length;
  const shortReview = reviewN - pickedReview.length;
  pickedCurrent.push(...drawWeighted(rng, current, shortReview, used, weight));
  const topUp = drawWeighted(rng, [...reviewPool, ...earlier], shortCurrent, used, weight);

  const others: PlannedRound[] = [
    ...pickedCurrent.map((w) => withGame({ itemId: w.id, role: 'current' }, gameId)),
    ...[...pickedReview, ...topUp].map((w) => withGame({ itemId: w.id, role: 'review' }, gameId)),
  ];
  // Every pack word has a meet card; notebook words are hers already.
  const arranged = arrangeRounds(sureWins, others, plan.rounds, rng);
  const rounds = focus?.contrast?.size
    ? addContrast(arranged, focus.contrast, length, rng, weight)
    : arranged;
  if (!input.meetNew) return rounds;
  const base = new Set(pack.words.filter((w) => w.source !== 'notebook').map((w) => w.id));
  const previewMeets = rounds.filter((r) => r.role === 'meet').length;
  return meetNewCurrent(
    rounds,
    progress,
    (id) => base.has(id) && !held?.has(id),
    undefined,
    Math.min(MAX_NEW_MEETS, newItems - previewMeets),
  );
}

/**
 * Rule (S23): contrast rounds for flagged voicing pairs. Up to `floor(length / CONTRAST_EVERY)`
 * contrast answers (by need, never one already in the session) replace middle `current` or
 * `review` rounds, never a sure win, a meet or a preview, and never two side by side.
 */
export function addContrast(
  rounds: readonly PlannedRound[],
  contrast: ReadonlyMap<string, string>,
  length: number,
  rng: Rng,
  weight: (w: PackWord) => number,
): PlannedRound[] {
  const out = rounds.slice();
  const inSession = new Set(out.map((r) => r.itemId));
  let pool: PackWord[] = [...contrast.keys()]
    .filter((id) => !inSession.has(id))
    .map((id) => ({ id, stage: null, source: 'base' as const }));
  for (let n = Math.floor(length / CONTRAST_EVERY); n > 0 && pool.length > 0; n--) {
    const slots = out.flatMap((r, i) =>
      (r.role === 'current' || r.role === 'review') &&
      !r.contrast &&
      !out[i - 1]?.contrast &&
      !out[i + 1]?.contrast
        ? [i]
        : [],
    );
    if (slots.length === 0) break;
    const pick = weightedPick(rng, pool, weight);
    pool = pool.filter((w) => w.id !== pick.id);
    const at = slots[randomInt(rng, slots.length)] as number;
    const was = out[at] as PlannedRound;
    out[at] = { ...was, itemId: pick.id, role: 'current', contrast: contrast.get(pick.id) };
  }
  return out;
}

export interface CustomSessionInput {
  length: number;
  progress: Progress;
  rng: Rng;
  gameId: GameId;
  /** Items of the next stages (only for games that allow preview); at most one is played. */
  preview?: readonly PackWord[];
  /** Decides how often a session has a preview item (default `DEFAULT_MIX`). */
  mix?: SessionMix;
  /** Stage order, so the preview comes from the nearest stage first. */
  stageOrder?: (stageId: string) => number;
  /** How middle rounds weigh items (`itemNeed`). */
  need?: NeedOptions;
  /** Ids that teach the same thing (`GameDef.sameAs`). */
  sameAs?: SameAs;
  /** Consolidating (S22): these items are drawn `FOCUS_BOOST` times as often. */
  focus?: ReadonlySet<string>;
  /** Items never in back-to-back rounds (`GameDef.apart`). */
  apart?: (a: string, b: string) => boolean;
  /** Items of the game's last sessions: drawn less, sure wins only if nothing else (S26d). */
  recent?: ReadonlySet<string>;
}

const kindOf = (item: PackWord): string => (item as CustomItem).kind ?? '';

/**
 * Plans a session of a `custom` game's own items (no current / review / preview split and no
 * meet rounds; `buildSession` first drops items whose stage she hasn't reached). The rules that
 * still apply:
 * - the first and last rounds are sure wins (a mastered item, else the easiest);
 * - the middle rounds are `current`, drawn by `itemNeed` (items she finds hard come more often);
 * - kinds alternate: round i has kind `kinds[(i + offset) % kinds.length]`;
 * - an item comes back only once every item of its kind has been used, never twice in a row;
 * - with `preview` items, see `addCustomPreview`.
 */
export function buildCustomSession(
  items: readonly PackWord[],
  input: CustomSessionInput,
): PlannedRound[] {
  const { length, progress, rng, gameId } = input;
  const plan = customRounds(
    items,
    length,
    progress,
    rng,
    gameId,
    input.need,
    input.focus,
    input.apart,
    input.recent,
  );
  return input.preview?.length ? addCustomPreview(plan, items, input.preview, input) : plan;
}

function customRounds(
  items: readonly PackWord[],
  length: number,
  progress: Progress,
  rng: Rng,
  gameId: GameId,
  need: NeedOptions = {},
  focus?: ReadonlySet<string>,
  apart?: (a: string, b: string) => boolean,
  recent?: ReadonlySet<string>,
): PlannedRound[] {
  if (items.length === 0 || length <= 0) return [];
  const kinds = [...new Set(items.map(kindOf))].sort();
  const offset = randomInt(rng, kinds.length);
  const weight = (w: PackWord) =>
    itemNeed({ id: w.id, hard: false }, progress, need) *
    // Rule (S26d): variety only while no unit is being consolidated: a letter game then
    // concentrates on the unit (its letters can't repeat within a session anyway).
    (focus ? (focus.has(w.id) ? FOCUS_BOOST : 1) : varietyFactor(recent, w.id));
  const used = new Set<string>();
  const out: PlannedRound[] = [];
  for (let i = 0; i < length; i++) {
    const kind = kinds[(i + offset) % kinds.length];
    const pool = items.filter((w) => kindOf(w) === kind);
    const previous = out.at(-1)?.itemId;
    let free = pool.filter((w) => !used.has(w.id));
    if (free.length === 0) free = pool.filter((w) => w.id !== previous);
    if (free.length === 0) free = pool;
    // Rule (S23): mirror letters never back to back: an unused item kept apart, else a used one
    // kept apart, before any other.
    if (previous && apart) {
      const away = (ws: readonly PackWord[]) => ws.filter((w) => !apart(previous, w.id));
      const unusedAway = away(free);
      const anyAway = away(pool.filter((w) => w.id !== previous));
      if (unusedAway.length > 0) free = unusedAway;
      else if (anyAway.length > 0) free = anyAway;
    }
    const sure = i === 0 || i === length - 1;
    const known = free.filter((w) => isMastered(progress, w.id));
    const id = sure
      ? pickSureWins(
          known.filter((w) => !recent?.has(w.id)),
          [...shuffle(rng, known), ...easiest(free, progress)],
          rng,
          1,
        )[0]
      : weightedPick(rng, free, weight).id;
    if (id === undefined) continue;
    used.add(id);
    out.push({ itemId: id, role: sure ? 'surewin' : 'current', gameId });
  }
  return out;
}

/**
 * Rules for a custom game's preview item (e.g. the letter of the next stage):
 * - at most one per session; how often follows the mix's preview share of the middle rounds
 *   (so less often after a session that went badly);
 * - it comes from the nearest stage that has preview items;
 * - it replaces a middle round (of its kind when it can), so sure wins stay first and last;
 * - if she hasn't met it, a `meet` round comes first, with at least one other round in between
 *   (never 2 preview-class rounds in a row). Too short a session for that gets no preview.
 */
export function addCustomPreview(
  plan: readonly PlannedRound[],
  items: readonly PackWord[],
  preview: readonly PackWord[],
  { progress, rng, gameId, mix = DEFAULT_MIX, stageOrder = () => 0, sameAs }: CustomSessionInput,
): PlannedRound[] {
  const middle = plan.length - 2;
  if (middle < 1 || preview.length === 0) return plan.slice();
  const counts = splitCounts(mix, middle, { current: middle, review: 0, preview: 1 }, rng);
  if (counts.preview < 1) return plan.slice();

  const order = (w: PackWord) => (w.stage === null ? 0 : stageOrder(w.stage));
  const nearest = Math.min(...preview.map(order));
  const item = shuffle(
    rng,
    preview.filter((w) => order(w) === nearest),
  )[0] as PackWord;
  const met = hasMet(progress, item.id, sameAs);
  // Middle indexes the preview can replace: after a meet needs one round before it (index ≥ 2).
  const slots = Array.from({ length: middle }, (_, i) => i + 1).filter((i) => met || i >= 2);
  if (slots.length === 0) return plan.slice();
  const kinds = new Map(items.map((w) => [w.id, kindOf(w)]));
  const sameKind = slots.filter((i) => kinds.get(plan[i]?.itemId ?? '') === kindOf(item));
  const pool = sameKind.length > 0 ? sameKind : slots;
  const at = pool[randomInt(rng, pool.length)] as number;

  const out = plan.slice();
  out[at] = { itemId: item.id, role: 'preview', gameId };
  if (!met) {
    // The meet goes in any gap from after the first sure win up to one round before the preview.
    const meetAt = 1 + randomInt(rng, at - 1);
    out.splice(meetAt, 0, { itemId: item.id, role: 'meet', gameId: 'meet' });
  }
  return out;
}
