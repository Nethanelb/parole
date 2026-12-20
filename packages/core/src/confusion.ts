/**
 * Voicing and mirror confusions (S23). A sound swap (P/B, T/D, F/V, C/G: the same mouth, the
 * throat vibrates or not) and a mirror swap (b/d, p/q: the same shape flipped) are different
 * profiles, so they are spotted and answered separately, and never counted together.
 *
 * Rules (agreed with the parents, 2026-12-20; the numbers are inferences, kept as constants):
 * - a swap is a wrong first answer that picked the pair's other letter (or, in a spelling, wrote
 *   it in place of the right one); a pair is flagged once she swaps it on `FLAG_DAYS` different
 *   days, only when her class has taught both letters;
 * - the flag clears when, of the last `CLEAR_OF` rounds testing the pair since it was flagged
 *   (contrast rounds, Che lettera, b d p q), at least `CLEAR_RIGHT` were right first try, on at
 *   least `CLEAR_DAYS` days; after that the swap days count again from zero, so the flag comes
 *   back only if the swap does, on 2 more days;
 * - a flagged voicing pair: each letter alone first (`boost`), then contrast rounds once both
 *   letters are secure, at most one per `CONTRAST_EVERY` scored rounds (1 contrast : ≥ 3 known);
 * - a flagged mirror pair: its letters stay in capitals (B and D aren't mirror images);
 * - while both letters of any pair are new, the later one in her class's order is held back:
 *   no session meets both letters of a pair as new (`heldLetters`, `heldItems`).
 */
import { isMastered } from './adaptive';
import { type LanguageRules, pairKey } from './lang';
import { dayNumber } from './mastery';
import type { Progress } from './progress';
import { CONTRAST_EVERY, hasMet, type SameAs } from './session';
import type { Attempt } from './types';

export type ConfusionKind = 'voicing' | 'mirror' | 'other';

/** Swaps on this many different days flag a pair. */
export const FLAG_DAYS = 2;
/** Of the last this many rounds testing a flagged pair… */
export const CLEAR_OF = 6;
/** …this many right first try clear its flag… */
export const CLEAR_RIGHT = 5;
/** …when the right ones fall on at least this many days. */
export const CLEAR_DAYS = 2;

/** The kind of a pair key ("B/P"), from the language's `confusionKinds`. */
export function confusionKind(pair: string, cfg: LanguageRules): ConfusionKind | undefined {
  return cfg.confusionKinds?.[pair];
}

/** The two letters of a pair key, lower case: "B/P" → ["b", "p"]. */
export function pairLetters(pair: string): [string, string] {
  const [a = '', b = ''] = pair.toLowerCase().split('/');
  return [a, b];
}

/**
 * The pair a wrong first answer swapped, if it was a swap of a pair with a kind:
 * - a round testing a pair (`pair` set: Che lettera, b d p q, contrast rounds): her choice was
 *   the pair's other letter, or the other spelling of a contrast pair;
 * - otherwise, with `textOf` (Dettato): her spelling is the word with one letter replaced by
 *   its partner.
 */
export function swapOf(
  a: Attempt,
  cfg: LanguageRules,
  textOf?: (itemId: string) => string | undefined,
): string | undefined {
  if (a.correctFirstTry || a.wrongChoice === undefined) return undefined;
  const wrong = a.wrongChoice.toLowerCase();
  if (a.pair) {
    if (!confusionKind(a.pair, cfg)) return undefined;
    const letters = pairLetters(a.pair);
    // A third letter (Che lettera at level 3) or another mirror letter isn't this pair's swap.
    if (Array.from(wrong).length === 1) return letters.includes(wrong) ? a.pair : undefined;
    return a.pair;
  }
  const text = textOf?.(a.itemId)?.toLowerCase();
  if (!text) return undefined;
  const right = Array.from(text);
  const hers = Array.from(wrong);
  if (right.length !== hers.length) return undefined;
  const diff = right.flatMap((ch, i) => (ch === hers[i] ? [] : [[ch, hers[i] as string]]));
  const [d] = diff;
  if (diff.length !== 1 || !d) return undefined;
  const key = pairKey(d[0] as string, d[1] as string);
  return confusionKind(key, cfg) ? key : undefined;
}

export interface ConfusionFlag {
  pair: string;
  kind: ConfusionKind;
  /** Different days with a swap. */
  days: number;
  swaps: number;
  /** When she last swapped it. */
  lastTs: number;
}

export interface FlagOptions {
  cfg: LanguageRules;
  /** Letters (lower case) her class has taught: a pair is flagged only when both are taught. */
  taught: ReadonlySet<string>;
  /** Word texts, to read swaps in spellings (Dettato). */
  textOf?: (itemId: string) => string | undefined;
  timeZone?: string;
}

/**
 * Rule: the pairs she mixes up now: swaps on ≥ `FLAG_DAYS` days, both letters taught, not
 * cleared since (see the module rules). Computed in one pass over her log, oldest first: the
 * log stays the source of truth. Most days first, then the most recent.
 */
export function confusionFlags(attempts: readonly Attempt[], opts: FlagOptions): ConfusionFlag[] {
  const { cfg, taught, textOf, timeZone } = opts;
  const byTime = [...attempts].sort((a, b) => a.ts - b.ts);
  const state = new Map<
    string,
    { days: Set<number>; swaps: number; lastTs: number; flagged: boolean; tests: Attempt[] }
  >();
  const of = (pair: string) => {
    let s = state.get(pair);
    if (!s) {
      s = { days: new Set(), swaps: 0, lastTs: 0, flagged: false, tests: [] };
      state.set(pair, s);
    }
    return s;
  };
  const isTaught = (pair: string) => pairLetters(pair).every((l) => taught.has(l));
  for (const a of byTime) {
    const swap = swapOf(a, cfg, textOf);
    if (swap && isTaught(swap)) {
      const s = of(swap);
      s.swaps += 1;
      s.lastTs = a.ts;
      s.days.add(dayNumber(a.ts, timeZone));
      if (!s.flagged && s.days.size >= FLAG_DAYS) {
        s.flagged = true;
        s.tests = [];
        continue;
      }
    }
    // A round testing a flagged pair counts towards clearing it (a swap counts as not right).
    const tested = a.pair ? state.get(a.pair) : undefined;
    if (!tested?.flagged) continue;
    tested.tests = [...tested.tests, a].slice(-CLEAR_OF);
    const right = tested.tests.filter((t) => t.correctFirstTry);
    const rightDays = new Set(right.map((t) => dayNumber(t.ts, timeZone))).size;
    if (tested.tests.length >= CLEAR_OF && right.length >= CLEAR_RIGHT && rightDays >= CLEAR_DAYS)
      state.set(a.pair as string, {
        days: new Set(),
        swaps: 0,
        lastTs: 0,
        flagged: false,
        tests: [],
      });
  }
  const out: ConfusionFlag[] = [];
  for (const [pair, s] of state) {
    if (!s.flagged) continue;
    out.push({
      pair,
      kind: confusionKind(pair, cfg) as ConfusionKind,
      days: s.days.size,
      swaps: s.swaps,
      lastTs: s.lastTs,
    });
  }
  return out.sort((a, b) => b.days - a.days || b.lastTs - a.lastTs);
}

export interface ConfusionPlan {
  /** Letter items to draw more often (a flagged voicing pair's letters, not yet secure). */
  boost: Set<string>;
  /** Flagged voicing pairs whose letters are both secure: ready for contrast rounds. */
  contrast: string[];
  /** Letters (lower case) of flagged mirror pairs: shown in capitals, never lower case. */
  capitals: Set<string>;
}

/**
 * Rule: what the flags change. A voicing pair: while either letter's item (`letterItem`, e.g.
 * `sound:p`) isn't secure, the unsecured letters are boosted and no contrast round comes; once
 * both are secure, the pair gets contrast rounds. A mirror pair: its letters stay in capitals.
 * `other` pairs change nothing (they show in the parents' card only).
 */
export function confusionPlan(
  flags: readonly ConfusionFlag[],
  progress: Progress,
  letterItem: (letter: string) => string,
): ConfusionPlan {
  const plan: ConfusionPlan = { boost: new Set(), contrast: [], capitals: new Set() };
  for (const f of flags) {
    const letters = pairLetters(f.pair);
    if (f.kind === 'voicing') {
      const loose = letters.filter((l) => !isMastered(progress, letterItem(l)));
      for (const l of loose) plan.boost.add(letterItem(l));
      if (loose.length === 0) plan.contrast.push(f.pair);
    } else if (f.kind === 'mirror') for (const l of letters) plan.capitals.add(l);
  }
  return plan;
}

/** How many contrast rounds a session of `length` scored rounds can have. */
export function contrastRounds(length: number): number {
  return Math.floor(length / CONTRAST_EVERY);
}

/** An item and the letters it teaches (lower case), e.g. a word and its units' letters. */
export interface LetterItem {
  id: string;
  letters: readonly string[];
}

/** Letters no met item teaches: met = met or answered (`hasMet`). */
export function newLetters(
  items: readonly LetterItem[],
  progress: Progress,
  sameAs?: SameAs,
): Set<string> {
  const all = new Set(items.flatMap((i) => i.letters));
  for (const i of items)
    if (hasMet(progress, i.id, sameAs)) for (const l of i.letters) all.delete(l);
  return all;
}

/**
 * Rule: for every pair with a kind whose letters are both new, the one that comes later in her
 * class's order (`order`, lower first; ties: the pair's second letter) is held back this session.
 */
export function heldLetters(
  cfg: LanguageRules,
  isNew: (letter: string) => boolean,
  order: (letter: string) => number,
): Set<string> {
  const held = new Set<string>();
  for (const pair of Object.keys(cfg.confusionKinds ?? {})) {
    const [a, b] = pairLetters(pair);
    if (!isNew(a) || !isNew(b)) continue;
    held.add(order(b) >= order(a) ? b : a);
  }
  return held;
}

/**
 * Rule: the items a session may not use as new: unmet items that teach a held letter. With
 * them out, no session meets both letters of a pair as new; a held letter comes in a later
 * session, once its partner has been met.
 */
export function heldItems(
  items: readonly LetterItem[],
  progress: Progress,
  cfg: LanguageRules,
  order: (letter: string) => number,
  sameAs?: SameAs,
): Set<string> {
  const fresh = newLetters(items, progress, sameAs);
  const held = heldLetters(cfg, (l) => fresh.has(l), order);
  const out = new Set<string>();
  if (held.size === 0) return out;
  for (const i of items)
    if (!hasMet(progress, i.id, sameAs) && i.letters.some((l) => held.has(l))) out.add(i.id);
  return out;
}
