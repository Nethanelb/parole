/**
 * Loads what a session needs (pack, progress, settings), plans it with core's `buildSession`
 * and hands it to the runner. Storage and audio are wired in here, never in the games.
 */
import type { LessonPack } from '@parole/content';
import {
  type Attempt,
  adaptClipId,
  applyAttempt,
  buildCheck,
  buildSession,
  checkPassed,
  createRng,
  gameLadder,
  type Level,
  lastPlayed,
  levelAfterSfida,
  MAX_GAME_LEVEL,
  needsDemo,
  type PlannedRound,
  type Progress,
  type Rng,
  reachedItems,
  recentItems,
  restEasier,
  sessionWentBadly,
  stepItems,
  stepsBehind,
  unitsReached,
  verificaHard,
} from '@parole/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { navigate } from '../app/router';
import { player } from '../audio';
import {
  attemptsRepo,
  getActivePack,
  getConfusions,
  getHardWords,
  getLearningPlan,
  getPositions,
  type LetterCase,
  progressRepo,
  settingsRepo,
} from '../data';
import { contrastAnswers } from '../games/quale-parola/round';
import { GAMES, gameReady, stepForGame } from '../games/registry';
import type { AnyGame, PlayClip, PlaySequence } from '../games/types';
import { t } from '../i18n';
import { logEvent } from '../log';
import { reportFromPlay } from '../report/collect';
import { verificaHistory } from '../verifica/verifica';
import { loadAvailability, offerGame, restGame } from './availability';
import { checkKey } from './checkKey';
import { type AttemptDraft, SessionRunner } from './SessionRunner';

export interface Loaded {
  pack: LessonPack;
  progress: Progress;
  plan: PlannedRound[];
  rng: Rng;
  ids: { childId: string; deviceId: string };
  /** A parent is testing: attempts are folded in memory only, never stored. */
  testMode: boolean;
  /**
   * This session is a check ("Sfida") of the game at `level` (S22g): passing it moves the game
   * up a level. `key` = step and level, for `checkWait`.
   */
  check?: { key: string; level: Level };
  /** The game's level from passed Sfide: rounds play at least at it (core's `roundLevel`). */
  floor?: Level;
  /** Her first session of this game: show its "how to play" demo first. */
  showHowTo?: boolean;
  /** Units reached at the game's step (undefined in test mode: the whole lesson shows). */
  taught?: ReadonlySet<string>;
  /** Her pace is slow (S22) or this game is paused (S22d): rounds play one level easier. */
  easier?: boolean;
  /** Steps an item is behind this game's step (core's `stepsBehind`): review plays harder. */
  behind?: (itemId: string) => number;
  /** The game offered if this one has to rest (S22f). */
  nextGame?: AnyGame;
  /** Letters she flips (S23): their rounds stay in capitals. */
  capitals?: ReadonlySet<string>;
  /** The parents' letter case (S18): Scrivi col dito traces lower-case b d p q with `lower`. */
  letterCase?: LetterCase;
}

/**
 * Clip players for a session: letter sounds play at her speed for each letter (core's
 * `adaptClipId`, from her progress when the session started), slow plays at learning speed.
 */
export function sessionPlayers(progress: Progress): {
  playClip: PlayClip;
  playSequence: PlaySequence;
} {
  return {
    playClip: (id, opts) => player.play(adaptClipId(id, progress, opts), opts?.rate),
    playSequence: (ids, gapMs, opts) =>
      player.playSequence(
        ids.map((id) => adaptClipId(id, progress, opts)),
        gapMs,
        opts?.rate,
      ),
  };
}

/**
 * Test mode answers, kept in memory only (never in her log) until test mode is turned off or
 * the app closes, so a parent trying several games doesn't get the same "Una parola nuova!"
 * card in each one (S19b).
 */
const tryAttempts: Attempt[] = [];
/** Test mode: demos seen in this app run (nothing is stored in test mode). */
const tryHowTo = new Set<string>();

/**
 * Whether her next session of `game` starts with its "how to play" demo (core's `needsDemo`):
 * never seen, or not played for 7+ days.
 */
async function needsHowTo(
  game: AnyGame,
  testMode: boolean,
  last: number | undefined,
  now: number,
): Promise<boolean> {
  if (testMode) return !tryHowTo.has(game.id);
  const seen = (await settingsRepo.get('howToSeen')).includes(game.id);
  return needsDemo(seen, last, now);
}

/** Remembers that she has seen `game`'s demo. */
async function sawHowTo(game: AnyGame, testMode: boolean): Promise<void> {
  if (testMode) {
    tryHowTo.add(game.id);
    return;
  }
  const seen = await settingsRepo.get('howToSeen');
  if (!seen.includes(game.id)) await settingsRepo.set('howToSeen', [...seen, game.id]);
}

/** Plans a session of `game` from what is stored (also the e2e test hook, see `testHooks.ts`). */
export async function loadSession(
  game: AnyGame,
  seed = Math.floor(Math.random() * 2 ** 32),
): Promise<Loaded> {
  const pack = await getActivePack();
  const now = Date.now();
  const [
    stored,
    positions,
    mix,
    struggled,
    ids,
    notebookHard,
    testMode,
    checkWait,
    letterCase,
    tests,
  ] = await Promise.all([
    progressRepo.get(),
    getPositions(pack, now),
    settingsRepo.get('mix'),
    settingsRepo.get('lastSessionStruggled'),
    settingsRepo.ids(),
    getHardWords(),
    settingsRepo.get('testMode'),
    settingsRepo.get('checkWait'),
    settingsRepo.get('letterCase'),
    verificaHistory(),
  ]);
  // S26d: what she missed in her last Verifica is a hard word in every game until the next one.
  const hard = new Set([...notebookHard, ...verificaHard(tests)]);
  // S22g: reading games play at her own step, listening games at the class's (test mode too:
  // a game not ready yet plays where it first has what it needs).
  const position = stepForGame(game, positions.game(game), pack);
  if (!testMode) tryAttempts.length = 0;
  const progress = tryAttempts.reduce((p, a) => applyAttempt(p, a), stored);
  const rng = createRng(seed);
  // S22: the gap between the class and her, and her pace, shape the session.
  const herPlan = await getLearningPlan(pack, progress, { now, remember: !testMode });
  const learning = herPlan.plan;
  // S22d/S22g: learn → play → Sfida → harder, per game: after enough good sessions of this game
  // at its level, with most of its step's items secure, the session is a Sfida (unless she just
  // tried one here and needs a play first). Passing it moves the game up a level, up to 3.
  // S23: the pairs she mixes up, and the letters held back so a pair is never new twice over.
  const ownItems = GAMES.filter((g) => g.itemsFrom === 'custom').flatMap((g) =>
    g.eligible(pack.words, pack).map((w) => w.id),
  );
  const mixups = await getConfusions(pack, progress, ownItems, { now });
  const step = stepItems(game.eligible(pack.words, pack), position.stageId);
  const level = positions.level(game.id);
  const key = checkKey(position.stageId, level);
  const ladder = gameLadder(herPlan.sessions, game.id, positions.since(game), step, progress);
  if (level < MAX_GAME_LEVEL && checkWait[game.id] !== key && ladder?.ready) {
    const plan = buildCheck(step, progress, rng, game.id);
    return {
      pack,
      progress,
      plan,
      rng,
      ids,
      testMode,
      check: { key, level },
      floor: level,
      letterCase,
    };
  }
  // S22d: 2 weak sessions in a row pause this game: nothing new, rounds one level easier.
  // S22f: so does the day after a rest for guessing, until a session that isn't weak.
  const ready = (id: string) => {
    const g = GAMES.find((x) => x.id === id);
    return !!g && gameReady(g, positions.mine, pack);
  };
  const avail = await loadAvailability(GAMES, herPlan.sessions, { now, testMode, ready });
  const afterRest = restEasier(herPlan.sessions, game.id, avail.rested[game.id]);
  const paused = (ladder?.paused ?? false) || afterRest;
  const focus = paused ? { ...learning.session, newItems: 0, slow: true } : learning.session;
  const stageOf = new Map(
    game.eligible(pack.words, pack).map((w) => [w.id, w.source === 'notebook' ? null : w.stage]),
  );
  // Contrast rounds (S23): only words she can read at her own step (both spellings are written,
  // even in a listening game).
  const reached = new Set(reachedItems(pack.words, pack, positions.mine).map((w) => w.id));
  const contrast = game.playsContrast
    ? new Map([...contrastAnswers(pack, mixups.plan.contrast)].filter(([id]) => reached.has(id)))
    : new Map<string, string>();
  const plan = buildSession({
    pack,
    progress,
    position,
    mix,
    game,
    rng,
    lastSessionStruggled: struggled,
    hard,
    meetNew: true,
    // For days unseen in the need score (an item she hasn't seen for days comes back).
    now,
    focus: {
      ...focus,
      held: mixups.held,
      boost: mixups.plan.boost,
      // S26d: what this game just played comes back less, so she can't learn the answers by heart.
      recent: recentItems(herPlan.sessions, game.id),
      ...(contrast.size > 0 ? { contrast } : {}),
    },
  });
  logEvent('plan', {
    game: game.id,
    mode: learning.mode,
    ...(learning.focus ? { focus: learning.focus } : {}),
    pace: learning.pace,
    ...(paused ? { paused: true } : {}),
    ...(afterRest ? { afterRest: true } : {}),
    ...(mixups.flags.length > 0
      ? { mixups: mixups.flags.map((f) => `${f.pair}:${f.kind}:${f.days}d`).join(' ') }
      : {}),
  });
  const open = GAMES.filter((g) => testMode || gameReady(g, positions.mine, pack));
  return {
    pack,
    progress,
    plan,
    rng,
    ids,
    testMode,
    ...(testMode ? {} : { taught: unitsReached(pack.curriculum, position.stageId) }),
    showHowTo: await needsHowTo(game, testMode, lastPlayed(herPlan.sessions, game.id), now),
    easier: learning.easier || paused,
    floor: level,
    behind: (id) => stepsBehind(pack, stageOf.get(id), position),
    nextGame: offerGame(game.id, open, avail, herPlan.sessions),
    capitals: mixups.plan.capitals,
    letterCase,
  };
}

/**
 * Saves what a finished session changes: whether it went badly, and for a check, the game's
 * new level (passed) or that this game waits for a normal session before the next check.
 */
export async function saveSessionEnd(
  gameId: string,
  firstTries: readonly boolean[],
  check: Loaded['check'],
  now = Date.now(),
): Promise<void> {
  await settingsRepo.set('lastSessionStruggled', sessionWentBadly(firstTries));
  const wait = { ...(await settingsRepo.get('checkWait')) };
  delete wait[gameId];
  // S22g: a passed Sfida makes only this game harder; its next Sfida counts sessions from now.
  if (check && checkPassed(firstTries)) {
    const levels = await settingsRepo.get('gameLevels');
    await settingsRepo.set('gameLevels', {
      ...levels,
      [gameId]: { level: levelAfterSfida(check.level), since: now },
    });
  } else if (check) wait[gameId] = check.key;
  await settingsRepo.set('checkWait', wait);
}

export function PlayScreen({ game }: { game: AnyGame }) {
  const [session, setSession] = useState(0);
  // Tagged with the session it was planned for: after "Ancora!" the previous plan must not be
  // shown (for one render) before the new one loads.
  const [state, setState] = useState<{ session: number; loaded: Loaded } | undefined>();
  const loaded = state?.session === session ? state.loaded : undefined;

  useEffect(() => {
    let live = true;
    // Sessions alternate the voice of words and sentences (Palmira, Isabella, …).
    player.nextVoice();
    loadSession(game)
      .then((l) => {
        if (!live) return;
        logEvent('session-start', {
          game: game.id,
          rounds: l.plan.map((r) => `${r.itemId}:${r.role}`).join(' '),
          check: !!l.check,
          test: l.testMode,
        });
        setState({ session, loaded: l });
      })
      .catch((error: unknown) => {
        console.warn('[parole] could not start the session', error);
        navigate({ name: 'home' });
      });
    return () => {
      live = false;
    };
  }, [game, session]);

  // Fixed for the whole session: letter sounds don't change speed mid-game.
  const players = useMemo(() => (loaded ? sessionPlayers(loaded.progress) : undefined), [loaded]);

  if (!loaded || !players) {
    return (
      <main class="screen">
        <p>{t('session.loading')}</p>
      </main>
    );
  }

  const { pack, ids } = loaded;
  let shadow = loaded.progress;
  const record = (draft: AttemptDraft) => {
    const attempt = {
      id: crypto.randomUUID(),
      ...ids,
      ts: Date.now(),
      packVersion: pack.version,
      ...draft,
    };
    if (!loaded.testMode) return attemptsRepo.add(attempt);
    // Test mode: the session still adapts, but nothing reaches her log.
    tryAttempts.push(attempt);
    shadow = applyAttempt(shadow, attempt);
    return Promise.resolve(shadow);
  };

  return (
    <SessionRunner
      key={session}
      game={game}
      pack={pack}
      plan={loaded.plan}
      progress={loaded.progress}
      rng={loaded.rng}
      record={record}
      playClip={players.playClip}
      playSequence={players.playSequence}
      stopAudio={player.stop}
      check={!!loaded.check}
      easier={loaded.easier}
      floor={loaded.floor}
      behind={loaded.behind}
      capitals={loaded.capitals}
      letterCase={loaded.letterCase}
      showHowTo={loaded.showHowTo}
      taught={loaded.taught}
      nextGame={loaded.nextGame}
      onRest={() => {
        logEvent('rest', { game: game.id, next: loaded.nextGame?.id });
        void restGame(game.id, loaded.testMode).catch((error: unknown) =>
          console.warn('[parole] could not save settings', error),
        );
      }}
      onNextGame={(gameId) => navigate({ name: 'play', gameId })}
      onHowToDone={() =>
        void sawHowTo(game, loaded.testMode).catch((error: unknown) =>
          console.warn('[parole] could not save settings', error),
        )
      }
      onFinish={(firstTries) => {
        logEvent('session-end', {
          game: game.id,
          firstTry: `${firstTries.filter(Boolean).length} of ${firstTries.length}`,
        });
        if (loaded.testMode) return;
        void saveSessionEnd(game.id, firstTries, loaded.check).catch((error: unknown) =>
          console.warn('[parole] could not save settings', error),
        );
      }}
      onReport={(note, round) => reportFromPlay(note, round)}
      testMode={loaded.testMode}
      onAgain={() => setSession((n) => n + 1)}
      onMenu={() => navigate({ name: 'home' })}
    />
  );
}
