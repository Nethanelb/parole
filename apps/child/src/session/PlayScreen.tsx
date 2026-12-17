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
  canMoveOn,
  checkPassed,
  checkReady,
  createRng,
  MAX_STEPS_AHEAD,
  nextStageId,
  type PlannedRound,
  type Progress,
  type Rng,
  sessionWentBadly,
  stepItems,
} from '@parole/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { navigate } from '../app/router';
import { player } from '../audio';
import {
  attemptsRepo,
  getActivePack,
  getHardWords,
  getLearningPlan,
  getPositions,
  progressRepo,
  settingsRepo,
} from '../data';
import { firstOpenStep, stageReached } from '../games/registry';
import type { AnyGame, PlayClip, PlaySequence } from '../games/types';
import { t } from '../i18n';
import { logEvent } from '../log';
import { type AttemptDraft, SessionRunner } from './SessionRunner';

export interface Loaded {
  pack: LessonPack;
  progress: Progress;
  plan: PlannedRound[];
  rng: Rng;
  ids: { childId: string; deviceId: string };
  /** A parent is testing: attempts are folded in memory only, never stored. */
  testMode: boolean;
  /** This session is a check ("Sfida") of her step; passing it unlocks `next`. */
  check?: { stageId: string; next: string };
  /** Her first session of this game: show its "how to play" demo first. */
  showHowTo?: boolean;
  /** Her pace is slow (S22): rounds play one level easier. */
  easier?: boolean;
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

/** Whether her next session of `game` starts with its "how to play" demo. */
async function needsHowTo(game: AnyGame, testMode: boolean): Promise<boolean> {
  if (!game.HowTo) return false;
  if (testMode) return !tryHowTo.has(game.id);
  return !(await settingsRepo.get('howToSeen')).includes(game.id);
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
  const [stored, positions, mix, struggled, ids, hard, testMode, checkWait] = await Promise.all([
    progressRepo.get(),
    getPositions(pack, now),
    settingsRepo.get('mix'),
    settingsRepo.get('lastSessionStruggled'),
    settingsRepo.ids(),
    getHardWords(),
    settingsRepo.get('testMode'),
    settingsRepo.get('checkWait'),
  ]);
  const herPosition = positions.play;
  // Test mode shows every game: one she hasn't reached plays at the first step where it opens.
  const position =
    testMode && !stageReached(game.minStage, herPosition, pack)
      ? { ...herPosition, stageId: firstOpenStep(game.minStage, pack) ?? game.minStage }
      : herPosition;
  if (!testMode) tryAttempts.length = 0;
  const progress = tryAttempts.reduce((p, a) => applyAttempt(p, a), stored);
  const rng = createRng(seed);
  // S22: the gap between the class and her, and her pace, shape the session.
  const { plan: learning } = await getLearningPlan(pack, progress, { now, remember: !testMode });
  // Learn → play → check → move on: once most of this game's items at her step are mastered,
  // the session is a check (unless she just tried one in this game and needs a play first).
  // S22: only at gap 0, and at most one step past the class.
  const step = stepItems(game.eligible(pack.words, pack), position.stageId);
  const next = nextStageId(pack, position.stageId);
  const moveOn = canMoveOn(pack, positions.classPos, next, learning.sfida, MAX_STEPS_AHEAD);
  if (next && moveOn && checkWait[game.id] !== position.stageId && checkReady(progress, step)) {
    const plan = buildCheck(step, progress, rng, game.id);
    return { pack, progress, plan, rng, ids, testMode, check: { stageId: position.stageId, next } };
  }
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
    focus: learning.session,
  });
  logEvent('plan', {
    game: game.id,
    mode: learning.mode,
    ...(learning.focus ? { focus: learning.focus } : {}),
    pace: learning.pace,
  });
  return {
    pack,
    progress,
    plan,
    rng,
    ids,
    testMode,
    showHowTo: await needsHowTo(game, testMode),
    easier: learning.easier,
  };
}

/**
 * Saves what a finished session changes: whether it went badly, and for a check, the step she
 * unlocked (passed) or that this game waits for a normal session before the next check.
 */
export async function saveSessionEnd(
  gameId: string,
  firstTries: readonly boolean[],
  check: Loaded['check'],
): Promise<void> {
  await settingsRepo.set('lastSessionStruggled', sessionWentBadly(firstTries));
  const wait = { ...(await settingsRepo.get('checkWait')) };
  delete wait[gameId];
  if (check && checkPassed(firstTries)) await settingsRepo.set('unlocked', check.next);
  else if (check) wait[gameId] = check.stageId;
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
      check={!!loaded.check}
      easier={loaded.easier}
      showHowTo={loaded.showHowTo}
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
      onAgain={() => setSession((n) => n + 1)}
      onMenu={() => navigate({ name: 'home' })}
    />
  );
}
