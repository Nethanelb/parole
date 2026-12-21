/**
 * Her Verifica (S22g): what it asks, how a round looks, and what a finished one changes.
 * The rules are core's (`verifica.ts`); this file picks the app's letters and words for them.
 *
 * - Letters are Il suono della lettera's items (the app says the letter's sound, or its
 *   syllables for a consonant); words are Dettato's (the app says the word).
 * - Every round is a Dettato round: she types what she hears with letter tiles.
 */
import type { LessonPack, Word } from '@parole/content';
import {
  type Attempt,
  buildVerifica,
  type CurriculumPosition,
  createRng,
  MEMO_WINDOW_DAYS,
  memorisedGames,
  nextStageId,
  type Progress,
  type Rng,
  shuffle,
  splitSessions,
  type VerificaResult,
  type VerificaRound,
  verificaOrder,
  verificaPool,
  verificaResults,
} from '@parole/core';
import {
  attemptsRepo,
  getActivePack,
  getPositions,
  type Positions,
  progressRepo,
  settingsRepo,
  unitsAfterPass,
} from '../data';
import { type DettatoRound, buildRound as dettatoRound, eligible } from '../games/dettato/round';
import { NO_PICTURE } from '../games/shared';
import { itemsFor, type SuonoLetteraItem, soundOf } from '../games/suono-lettera/round';

/** Letters that are not the answer, in a letter round. */
export const LETTER_DISTRACTORS = 3;
/** Next-step words are short (letters first; a word only when the step has too few letters). */
const NEXT_WORD_MAX_LETTERS = 5;

/** One item of a Verifica: a letter or a word. */
export type VerificaItem =
  | { kind: 'letter'; id: string; letter: SuonoLetteraItem }
  | { kind: 'word'; id: string; word: Word };

/** The letters and words a Verifica can ask, by id. */
export function verificaItems(pack: LessonPack): Map<string, VerificaItem> {
  const items = new Map<string, VerificaItem>();
  for (const letter of itemsFor(pack))
    items.set(letter.id, { kind: 'letter', id: letter.id, letter });
  for (const w of eligible(pack.words)) {
    if (w.source === 'base') items.set(w.id, { kind: 'word', id: w.id, word: w as Word });
  }
  return items;
}

const stageOf = (item: VerificaItem): string | null =>
  item.kind === 'letter' ? item.letter.stage : item.word.stage;

/** What steers the next Verifica (S26d): see core's `verificaOrder`. */
export interface VerificaSteer {
  /** Items she missed in her last Verifica: asked again first. */
  retest: readonly string[];
  /** Items of the games she is memorising: does she know them away from the game? */
  memorised: readonly string[];
}

/**
 * The rounds of her Verifica at her own step (`mine`): learned letters and words, her step's
 * first (core's `verificaPool`, shuffled within a step), and 2 of her next step's, letters first.
 * S26d: her last misses come first, then items of the games she is memorising (`steer`).
 */
export function planVerifica(
  pack: LessonPack,
  progress: Progress,
  mine: CurriculumPosition,
  rng: Rng,
  steer: VerificaSteer = { retest: [], memorised: [] },
): VerificaRound[] {
  const items = [...verificaItems(pack).values()];
  const order = (id: string) => pack.curriculum.find((s) => s.id === id)?.order;
  const staged = shuffle(rng, items).map((item) => ({
    id: item.id,
    stage: stageOf(item),
    source: 'base' as const,
  }));
  const pool = verificaOrder(
    verificaPool(staged, progress, order(mine.stageId) ?? 0, order).map((w) => w.id),
    steer.retest,
    shuffle(rng, steer.memorised),
  );
  const nextId = nextStageId(pack, mine.stageId);
  const atNext = items.filter((i) => stageOf(i) === nextId);
  const letters = atNext.filter((i) => i.kind === 'letter').map((i) => i.id);
  const words = atNext
    .filter((i) => i.kind === 'word' && i.word.text.length <= NEXT_WORD_MAX_LETTERS)
    .map((i) => i.id);
  const next = letters.length >= 2 ? letters : [...letters, ...shuffle(rng, words).slice(0, 2)];
  return buildVerifica(pool, next, rng);
}

/** A letter round: one slot, the letter and `LETTER_DISTRACTORS` other letters she has met. */
function letterRound(
  item: SuonoLetteraItem,
  pack: LessonPack,
  rng: Rng,
  known: readonly string[],
): DettatoRound {
  const others = shuffle(
    rng,
    [...new Set([...known, ...pack.language.alphabet])].filter((l) => l !== item.letter),
  ).slice(0, LETTER_DISTRACTORS);
  const sound = soundOf(item);
  return {
    itemId: item.id,
    correctId: item.letter,
    clipIds: { prompt: sound, slow: sound },
    hintKey: 'games.dettato.hint',
    revealText: item.letter,
    emoji: NO_PICTURE,
    picture: false,
    size: 1,
    tiles: shuffle(rng, [
      { id: 'a0', letter: item.letter },
      ...others.map((letter, i) => ({ id: `d${i}`, letter })),
    ]),
  };
}

/** The Dettato round for one Verifica item (words at level 1: no hints, so no extra tiles). */
export function verificaRound(
  item: VerificaItem,
  pack: LessonPack,
  rng: Rng,
  knownLetters: readonly string[],
): DettatoRound {
  return item.kind === 'letter'
    ? letterRound(item.letter, pack, rng, knownLetters)
    : dettatoRound(item.word, { pack, rng, level: 1 });
}

export interface LoadedVerifica {
  pack: LessonPack;
  progress: Progress;
  rounds: VerificaRound[];
  items: Map<string, VerificaItem>;
  /** Letters she has met (the letter rounds' other tiles). */
  known: string[];
  rng: Rng;
  ids: { childId: string; deviceId: string };
  testMode: boolean;
  positions: Positions;
}

export async function loadVerifica(
  seed = Math.floor(Math.random() * 2 ** 32),
): Promise<LoadedVerifica> {
  const pack = await getActivePack();
  const now = Date.now();
  const [progress, positions, ids, testMode, attempts] = await Promise.all([
    progressRepo.get(),
    getPositions(pack),
    settingsRepo.ids(),
    settingsRepo.get('testMode'),
    attemptsRepo.all(),
  ]);
  const rng = createRng(seed);
  const items = verificaItems(pack);
  const known = itemsFor(pack)
    .filter((l) => (progress.words[l.id]?.appearances ?? 0) > 0)
    .map((l) => l.letter);
  const rounds = planVerifica(pack, progress, positions.mine, rng, verificaSteer(attempts, now));
  return { pack, progress, rounds, items, known, rng, ids, testMode, positions };
}

/**
 * S26d: what steers her next Verifica: her last one's misses, and the items of the games she is
 * memorising (their last sessions' answers).
 */
export function verificaSteer(attempts: readonly Attempt[], now: number): VerificaSteer {
  const retest = verificaResults(attempts).at(-1)?.missed ?? [];
  const recent = splitSessions(attempts.filter((a) => now - a.ts < MEMO_WINDOW_DAYS * 86_400_000));
  const games = [...new Set(recent.map((s) => s.gameId))];
  const memo = new Set(memorisedGames(recent, games, now).map((m) => m.gameId));
  const memorised = [
    ...new Set(
      recent
        .filter((s) => memo.has(s.gameId))
        .flatMap((s) => s.attempts.filter((a) => a.role !== 'meet').map((a) => a.itemId)),
    ),
  ];
  return { retest, memorised };
}

/** Her Verifiche, oldest first (from the attempts log: the source of truth). */
export async function verificaHistory(): Promise<VerificaResult[]> {
  return verificaResults(await attemptsRepo.all());
}

/**
 * A finished Verifica: a pass moves her own step one step (no cap at the class, parents
 * 2026-12-19). Returns whether her step moved.
 */
export async function saveVerificaEnd(
  pack: LessonPack,
  positions: Positions,
  result: VerificaResult,
  now = Date.now(),
): Promise<boolean> {
  if (!result.passed) return false;
  const units = unitsAfterPass(pack, positions.myStep.units);
  if (!units) return false;
  await settingsRepo.set('myStep', { units, since: now, setBy: 'verifica' });
  return true;
}

/** The answer to record for a round: what she spelled, scored with one try (no retry). */
export function verificaAttempt(
  round: VerificaRound,
  dettato: DettatoRound,
  answer: string,
  responseMs: number,
): Omit<Attempt, 'id' | 'childId' | 'deviceId' | 'ts' | 'packVersion'> {
  const correct = answer === dettato.correctId;
  return {
    gameId: 'verifica',
    skill: dettato.size === 1 ? 'letter-sound' : 'dictation',
    itemId: round.itemId,
    role: round.next ? 'preview' : 'verifica',
    correctFirstTry: correct,
    ...(correct ? {} : { wrongChoice: answer }),
    responseMs,
    tries: 1,
    pictureShown: dettato.picture === true,
  };
}
