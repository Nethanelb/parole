/**
 * Plays a planned session: one round after another, each in its game's View (or a meet round).
 * The confidence rules are enforced here and in core: only the first try counts, a wrong
 * answer gets a gentle hint and a retry, 2 misses in a row bring an easy word
 * (`adjustAfterMiss`), 3 offer the calm corner. Every attempt is written before moving on: once
 * the round is won (with her number of tries), or when she leaves it half-way (`left`: no star).
 * ⏸ (or the screen turning off) pauses the session: audio stops, the round's clock stops (S22e).
 * S22f: every game starts with a demo the first time (and after 7+ days); ❓ replays it. Signs of
 * guessing (core's `guessStep`) replay it once, then end the game on an easy win and offer another.
 */
import type { LessonPack, Word } from '@parole/content';
import {
  type Attempt,
  adjustAfterMiss,
  checkPassed,
  clip,
  fullJars,
  type GuessStep,
  guessStep,
  hidePicture,
  knownEasyWords,
  type Level,
  LOWER_CASE_LEVEL,
  type PlannedRound,
  type Progress,
  type Rng,
  type RoundTries,
  roundLevel,
  UI_CLIP_KEYS,
  type UiClipKey,
} from '@parole/core';
import { ColoredWord, TapButton } from '@parole/ui';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Jar } from '../album/Jar';
import { Calm } from '../calm/Calm';
import { GameDemo } from '../games/demo/Demo';
import { demoItem } from '../games/demo/item';
import { playRef, sequenceOf } from '../games/demo/play';
import type {
  AnswerOutcome,
  AnyGame,
  ClipRef,
  ClipResult,
  MeetCard,
  PlayClip,
  PlayOptions,
  PlaySequence,
  Round,
} from '../games/types';

/** After a right answer, the next round waits at most this long for the win sound to end. */
export const WIN_AUDIO_MAX_MS = 6000;

/** The 🐢 button and hints: letter sounds stay at learning speed. */
const SLOW: PlayOptions = { slow: true };
/** The 🐢: a round with no slow recording plays its clip slowed down (`slowRate`). */
const slowOpts = (round: Round): PlayOptions =>
  round.slowRate ? { ...SLOW, rate: round.slowRate } : SLOW;

import type { LogEvent } from '../data';
import { picture } from '../games/picture';
import { type MessageKey, t } from '../i18n';
import { logEvent } from '../log';
import { HoldBug } from '../report/HoldBug';
import { PlayReport } from '../report/PlayReport';
import { italianVowel } from './lang';
import { MeetRound, wordMeetCard } from './MeetRound';
import { type PraiseKey, praiseFor } from './praise';

/** What the runner knows about an attempt; the caller adds ids, time and pack version. */
export type AttemptDraft = Pick<
  Attempt,
  | 'gameId'
  | 'skill'
  | 'itemId'
  | 'role'
  | 'correctFirstTry'
  | 'wrongChoice'
  | 'pair'
  | 'responseMs'
  | 'tries'
  | 'pictureShown'
  | 'production'
  | 'left'
>;

export interface SessionRunnerProps {
  game: AnyGame;
  pack: LessonPack;
  plan: readonly PlannedRound[];
  /** Progress when the session starts. */
  progress: Progress;
  rng: Rng;
  /** Writes the attempt; resolves with the new progress once it is stored. */
  record: (draft: AttemptDraft) => Promise<Progress>;
  /** Must be a stable function (it is an effect dependency). */
  playClip: PlayClip;
  /**
   * Plays a clip sequence with gaps (the player's `playSequence`, which a newer clip cuts short).
   * Default: `playClip` one after the other, waiting `gapMs` in between.
   */
  playSequence?: PlaySequence;
  /** First-try results of the scored rounds, in order, when the session ends. */
  onFinish: (firstTries: boolean[]) => void;
  onAgain: () => void;
  onMenu: () => void;
  now?: () => number;
  /** Stops any clip playing (the pause, S22e). */
  stopAudio?: () => void;
  /** Pause after a correct answer before the next round. */
  pauseMs?: number;
  /** Show the game's demo before the first round (core's `needsDemo`). */
  showHowTo?: boolean;
  /** She has seen the demo. */
  onHowToDone?: () => void;
  /** Units reached at the game's step, for a lesson that grows with them (Dura o dolce?). */
  taught?: ReadonlySet<string>;
  /** She kept guessing (S22f): the game rests for the day. Called once, when it is decided. */
  onRest?: () => void;
  /** The game offered at the end after a rest (core's `nextGame`), and how to start it. */
  nextGame?: Pick<AnyGame, 'id' | 'icon' | 'titleKey'>;
  onNextGame?: (gameId: string) => void;
  /** Tests: the demo hand's pace. */
  demoStepMs?: number;
  /** The session is a check ("Sfida"): a badge while playing, and the result at the end. */
  check?: boolean;
  /** Her pace is slow (S22) or the game is paused (S22d): every round plays one level easier. */
  easier?: boolean;
  /** Steps an item is behind the game's step: review rounds of earlier steps play harder (S22d). */
  behind?: (itemId: string) => number;
  /** The game's level from passed Sfide (S22g): rounds play at least at it. */
  floor?: Level;
  /**
   * Letters (lower case) she flips (a flagged mirror pair, S23): a round with one of them stays
   * in capitals, where B and D aren't mirror images.
   */
  capitals?: ReadonlySet<string>;
  /** The parents' letter case (S18), for games that draw letters themselves (Scrivi col dito). */
  letterCase?: 'upper' | 'lower';
  /**
   * A parent's report about the round on screen (S23b: the 🐞 held for 3 s). Without it the
   * 🐞 isn't shown.
   */
  onReport?: (note: string, round: LogEvent | undefined) => Promise<void>;
  /** Test mode: a parent is playing, so the 🐞 is in full colour and opens with one tap. */
  testMode?: boolean;
}

type Phase = 'playing' | 'won' | 'end';

/** Test builds expose the right answer so e2e tests can answer wrong, then right, on purpose. */
const SHOW_ANSWER = import.meta.env.MODE === 'test';

export function SessionRunner(props: SessionRunnerProps) {
  const { game, pack, rng, record, playClip, onFinish, onAgain, onMenu } = props;
  const now = props.now ?? Date.now;
  const pauseMs = props.pauseMs ?? 1800;
  const playSequence = useMemo(
    () => props.playSequence ?? sequenceOf(playClip),
    [props.playSequence, playClip],
  );
  const restedRef = useRef(false);

  const [plan, setPlan] = useState<PlannedRound[]>(() => props.plan.slice());
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>(props.plan.length === 0 ? 'end' : 'playing');
  const [hint, setHint] = useState<
    { key: MessageKey; params?: Record<string, string>; show?: Round['hintShow'] } | undefined
  >();
  const [offerCalm, setOfferCalm] = useState(false);
  const [howTo, setHowTo] = useState(() => !!props.showHowTo);
  /** A game whose demo is a lesson, when the lesson isn't due: 📖 again or ▶️ play first. */
  const [offer, setOffer] = useState(
    () => !props.showHowTo && !!props.game.lesson && props.plan.length > 0,
  );
  const [calmOpen, setCalmOpen] = useState(false);
  /** ⏸ pressed or the app hidden (S22e): nothing moves until she taps ▶️. */
  const [paused, setPaused] = useState(false);
  /** A parent's report form is open over the paused game (S23b). */
  const [reporting, setReporting] = useState(false);
  /** The round on screen as the event log has it, for a report about it (S23b). */
  const roundEvent = useRef<LogEvent | undefined>(undefined);
  const [heard, setHeard] = useState<ClipResult | undefined>();
  /** The clip of a `follow` prompt being said: its picture lights up (S22f). */
  const [saying, setSaying] = useState<number | undefined>();
  /** She kept guessing: the session ends on a win and another game is offered (S22f). */
  const [rested, setRested] = useState(false);
  const [stars, setStars] = useState(props.progress.stars);
  const [checkResult, setCheckResult] = useState<'passed' | 'notYet' | undefined>();
  /** The praise for effort on the end screen (S24), said after "Bravissima!". */
  const [praise, setPraise] = useState<PraiseKey | undefined>();
  const startStars = useRef(props.progress.stars).current;

  const progress = useRef(props.progress);
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  const tries = useRef(0);
  const startTs = useRef(now());
  const streak = useRef(0);
  const firstTries = useRef<boolean[]>([]);
  /** The round's attempt after a wrong first try: saved once she gets it (or leaves). */
  const draft = useRef<AttemptDraft | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** When the current break (pause or calm corner) began; its length is left out of the answer time. */
  const breakFrom = useRef<number | undefined>(undefined);
  const pausedRef = useRef(false);
  /** A move to the next round that came while paused: it runs on resume. */
  const heldAdvance = useRef<(() => void) | undefined>(undefined);
  /** False once the runner has unmounted: a late win sound must not move a gone session on. */
  const live = useRef(true);
  /** Counts plays: a `follow` sequence stops when another clip starts (or on pause). */
  const playTurn = useRef(0);
  /** The round's prompt is still playing: a wrong tap now is a sign of guessing (S22f). */
  const promptOn = useRef(false);
  /** Wrong taps before the prompt ended, this round. */
  const early = useRef(0);
  /** The round whose state (tries, clock) was set up: a demo mid-round must not reset it. */
  const startedFor = useRef<number | undefined>(undefined);
  /** Finished rounds since the last demo, and demos replayed for guessing (core's `guessStep`). */
  const sinceDemo = useRef<RoundTries[]>([]);
  const demos = useRef(0);
  /** A demo to show before the next round. */
  const demoNext = useRef(false);

  const words = useMemo(() => new Map(pack.words.map((w) => [w.id, w])), [pack]);
  // The easy item brought in after 2 misses must be one this game can play.
  const candidates = useMemo(
    () => new Set(game.eligible(pack.words, pack).map((w) => w.id)),
    [game, pack],
  );
  // The demo plays an item that isn't in her session (it mustn't give an answer away).
  const demo = useMemo(() => demoItem(game, pack, props.progress, props.plan), [game, pack]);
  const planned = plan[index];
  const word: Word | undefined = planned ? words.get(planned.itemId) : undefined;
  const isMeet = planned?.role === 'meet';
  const item: unknown = planned
    ? game.findItem
      ? game.findItem(planned.itemId, pack)
      : word
    : undefined;

  // Her level for the item, from her results when the session started (fixed for the session,
  // like the letter-sound speed), harder for earlier steps (core's `roundLevel`). From level 3
  // the round is shown in lower case.
  const level: Level = planned
    ? roundLevel(props.progress, planned.itemId, {
        role: planned.role,
        behind: props.behind?.(planned.itemId) ?? 0,
        easier: props.easier,
        floor: props.floor,
      })
    : 1;
  // Rule (S23): not for letters she flips; b d p q is about the lower-case shapes, so it keeps them.
  const flips = (text: string) =>
    Array.from(text.toLowerCase()).some((c) => props.capitals?.has(c));
  const keepCapitals =
    game.id !== 'bdpq' && !!planned && flips(word?.text ?? planned.itemId.replace(/^.*:/, ''));
  const lowerCase = !isMeet && level >= LOWER_CASE_LEVEL && !keepCapitals;
  // A check round at level ≥ 2 hides the picture: only reading gets it right (S18c). Never in a
  // listening game (S22g): it must not need reading.
  const noPicture = !game.byEar && hidePicture(planned?.role, level);
  // Built once per round; `buildRound` is pure, so the rng is only consumed here.
  const round: Round | undefined = useMemo(
    () =>
      item && !isMeet
        ? game.buildRound(item, {
            pack,
            rng,
            level,
            noPicture,
            pairs: props.progress.pairs,
            ...(props.letterCase ? { letterCase: props.letterCase } : {}),
            ...(planned?.contrast && game.playsContrast ? { contrast: planned.contrast } : {}),
          })
        : undefined,
    [index, planned?.itemId, isMeet],
  );
  // The n-th meet of an item shows its n-th example (rotating, so no picture is "the" answer).
  const meets = planned ? (props.progress.words[planned.itemId]?.meets ?? 0) : 0;
  const meetCard: MeetCard | undefined = useMemo(() => {
    if (!isMeet) return undefined;
    if (word) return wordMeetCard(word);
    return item && game.meetCard ? game.meetCard(item, pack, meets) : undefined;
  }, [index, planned?.itemId, isMeet]);

  // Event log (S19c): which round was on screen, so a report can point at it.
  useEffect(() => {
    if (!planned || phase === 'end') return;
    const data = {
      game: planned.gameId ?? game.id,
      n: index + 1,
      item: planned.itemId,
      role: planned.role,
      level,
      answer: round?.correctId,
    };
    const ts = Date.now();
    logEvent('round', data, ts);
    roundEvent.current = {
      ts,
      kind: 'round',
      data: Object.fromEntries(
        Object.entries(data).filter(([, v]) => v !== undefined),
      ) as LogEvent['data'],
    };
  }, [index, planned?.itemId]);

  /**
   * Plays one clip or a sequence, and remembers how it went (a missing clip shows 🔇). While the
   * round's prompt plays, `promptOn` is set (wrong taps then are early, S22f).
   */
  const play = useCallback(
    async (ref: ClipRef, opts: PlayOptions = {}): Promise<ClipResult> => {
      const turn = ++playTurn.current;
      const mine = () => playTurn.current === turn;
      promptOn.current = !!round && ref === round.clipIds.prompt;
      const r = await playRef(
        ref,
        {
          playClip,
          playSequence,
          onSaying: (i) => {
            if (mine() && live.current) setSaying(i);
          },
          cancelled: () => !mine(),
        },
        opts,
      );
      if (mine()) {
        promptOn.current = false;
        if (live.current) setHeard(r);
      }
      return r;
    },
    [playClip, playSequence, round],
  );

  /** Plays clips one after the other; stops at the first one that can't play. */
  const playInOrder = async (refs: readonly ClipRef[], opts: PlayOptions = {}) => {
    for (const ref of refs) {
      const r = await play(ref, opts);
      if (r === 'stopped' || r === 'blocked') return;
    }
  };

  // A new round: reset its state and say the prompt. A layout effect, so it runs before she can
  // tap the new round (a plain effect waits for the next frame).
  // After a demo in the middle of a round (❓), the round goes on: same tries, same clock.
  useLayoutEffect(() => {
    if (phase === 'end' || howTo || offer) return;
    if (startedFor.current !== index) {
      startedFor.current = index;
      tries.current = 0;
      early.current = 0;
      startTs.current = now();
      setHint(undefined);
      setHeard(undefined);
    }
    if (round && round.autoPlay !== false) void play(round.clipIds.prompt);
  }, [index, round, howTo, offer]);

  const finish = () => {
    setPhase('end');
    if (props.check) setCheckResult(checkPassed(firstTries.current) ? 'passed' : 'notYet');
    onFinish(firstTries.current.slice());
    const next = restedRef.current ? props.nextGame : undefined;
    const offer = next ? (`ora-${next.id}` as UiClipKey) : undefined;
    const lode = praiseFor(game.id, firstTries.current, { rested: restedRef.current });
    setPraise(lode);
    void playInOrder([
      clip.ui('bravissima'),
      ...(lode ? [clip.ui(lode)] : []),
      ...(offer && UI_CLIP_KEYS.includes(offer) ? [clip.ui(offer)] : []),
    ]);
  };

  /** Waits for the attempt to be stored, then moves to the next round. */
  const advance = async (from: number, length: number) => {
    try {
      await pending.current;
    } finally {
      const go = () => {
        if (from + 1 >= length) finish();
        else {
          // A sign of guessing: the demo again before the next round (S22f).
          if (demoNext.current) {
            demoNext.current = false;
            setHowTo(true);
          }
          setIndex(from + 1);
          setPhase('playing');
        }
      };
      if (pausedRef.current) heldAdvance.current = go;
      else go();
    }
  };

  /** A break starts (pause or calm corner): the round's clock stops. */
  const startBreak = () => {
    breakFrom.current ??= now();
  };
  /** The break ends: the round's clock goes on as if no time had passed. */
  const endBreak = () => {
    if (breakFrom.current === undefined) return;
    startTs.current += now() - breakFrom.current;
    breakFrom.current = undefined;
  };

  const pause = (why: 'button' | 'hidden' | 'report') => {
    if (pausedRef.current || phase === 'end') return;
    pausedRef.current = true;
    setPaused(true);
    startBreak();
    playTurn.current += 1;
    promptOn.current = false;
    setSaying(undefined);
    props.stopAudio?.();
    logEvent('pause', { why, round: index + 1 });
  };
  const resume = () => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    setPaused(false);
    if (!calmOpen) endBreak();
    logEvent('resume', { round: index + 1 });
    const go = heldAdvance.current;
    heldAdvance.current = undefined;
    if (go) go();
    else if (phase === 'playing' && round && !howTo) void play(round.clipIds.prompt);
  };
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  // The screen turns off or she leaves the app: pause (S22e).
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') pauseRef.current('hidden');
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const save = (attempt: AttemptDraft) => {
    pending.current = record(attempt)
      .then((p) => {
        progress.current = p;
        setStars(p.stars);
      })
      .catch((error: unknown) => console.warn('[parole] could not save attempt', error));
  };

  /** Saves the round's attempt if it is still waiting (she left before getting it right). */
  const flush = (left = false) => {
    const d = draft.current;
    draft.current = undefined;
    if (d) save(left ? { ...d, tries: tries.current, left: true } : { ...d, tries: tries.current });
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  // A layout effect: registered right after the first render, so leaving early still saves.
  useLayoutEffect(
    () => () => {
      live.current = false;
      clearTimeout(timer.current);
      flushRef.current(true);
    },
    [],
  );

  /**
   * A round is won (S22f): signs of guessing since the last demo replay the demo once; then the
   * game ends on an easy win (`plan` cut after one easy known item) and rests. Returns the plan.
   */
  const afterWin = (current: PlannedRound[]): PlannedRound[] => {
    if (planned?.role === 'meet') return current;
    sinceDemo.current.push({ tries: tries.current, early: early.current });
    const step: GuessStep = restedRef.current
      ? 'none'
      : guessStep(sinceDemo.current, demos.current);
    if (step === 'none') return current;
    logEvent('guessing', { step, round: index + 1, game: game.id });
    if (step === 'demo') {
      demos.current += 1;
      sinceDemo.current = [];
      if (index + 1 < current.length) demoNext.current = true;
      return current;
    }
    restedRef.current = true;
    setRested(true);
    props.onRest?.();
    const inPlan = new Set(current.map((r) => r.itemId));
    const easy = knownEasyWords(progress.current).find(
      (id) => !inPlan.has(id) && candidates.has(id),
    );
    const kept = current.slice(0, index + 1);
    if (easy)
      kept.push({
        itemId: easy,
        role: 'surewin',
        ...(planned?.gameId ? { gameId: planned.gameId } : {}),
      });
    setPlan(kept);
    return kept;
  };

  const onAnswer = (choiceId: string): AnswerOutcome => {
    if (phase !== 'playing' || !round || !planned) return 'retry';
    const correct = choiceId === round.correctId;
    tries.current += 1;
    // A wrong tap before the prompt has ended: she didn't listen (a right one may be knowing).
    if (!correct && promptOn.current) early.current += 1;
    if (!correct) logEvent('miss', { item: round.itemId, picked: choiceId, try: tries.current });
    let current = plan;
    if (tries.current === 1) {
      firstTries.current.push(correct);
      const first: AttemptDraft = {
        gameId: planned.gameId ?? game.id,
        skill: game.skill,
        itemId: round.itemId,
        role: planned.role,
        correctFirstTry: correct,
        responseMs: Math.max(0, Math.round(now() - startTs.current)),
        pictureShown: round.picture === true,
      };
      if (!correct) first.wrongChoice = choiceId;
      if (round.pair) first.pair = round.pair;
      if (round.production) first.production = true;
      draft.current = first;
      if (correct) {
        streak.current = 0;
        setOfferCalm(false);
      } else {
        streak.current += 1;
        const adjusted = adjustAfterMiss(plan, index, streak.current, progress.current, candidates);
        current = adjusted.plan;
        setPlan(current);
        if (adjusted.offerCalm) setOfferCalm(true);
      }
    }
    if (correct) {
      flush();
      current = afterWin(current);
      setPhase('won');
      setHint(undefined);
      const said = round.winClipIds?.length
        ? playInOrder(round.winClipIds)
        : play(round.clipIds.prompt);
      const length = current.length;
      // Move on once the win sound has finished (a 3-syllable word was cut off, S19b), and
      // never sooner than `pauseMs`; a clip that never ends can't hold the game up.
      const pause = new Promise<void>((r) => {
        timer.current = setTimeout(r, pauseMs);
      });
      const cap = new Promise<void>((r) => setTimeout(r, pauseMs + WIN_AUDIO_MAX_MS));
      const from = index;
      void Promise.all([pause, Promise.race([said, cap])]).then(() => {
        if (live.current) void advance(from, length);
      });
      return 'correct';
    }
    // Every miss gets the same hint (S19b: the 1st said "pa · pà", the 2nd the whole word).
    setHint({
      key: tries.current === 1 ? round.hintKey : 'hint.tryAgain',
      params: round.hintParams,
      show: round.hintShow,
    });
    if (round.hintClipIds?.length) void playInOrder(round.hintClipIds, SLOW);
    else void play(round.clipIds.slow, slowOpts(round));
    return 'retry';
  };

  /**
   * The keyboard / screen-reader skip of a game that can't be played by tapping (S26: Scrivi col
   * dito's "Fatto"): the round ends unscored. A miss already made still counts.
   */
  const onSkip = () => {
    if (phase !== 'playing' || !round) return;
    logEvent('skip', { item: round.itemId, round: index + 1, game: game.id });
    flush();
    setPhase('won');
    setHint(undefined);
    void advance(index, plan.length);
  };

  const onMeetDone = () => {
    if (!planned || phase !== 'playing') return;
    setPhase('won');
    save({
      gameId: 'meet',
      skill: 'meet',
      itemId: planned.itemId,
      role: 'meet',
      correctFirstTry: true,
      responseMs: Math.max(0, Math.round(now() - startTs.current)),
    });
    void advance(index, plan.length);
  };

  const openCalm = () => {
    startBreak();
    setCalmOpen(true);
  };

  const View = game.View;
  return (
    <main
      class="screen session"
      data-phase={phase}
      data-round={index}
      data-level={round ? level : undefined}
      data-round-case={
        phase === 'end'
          ? undefined
          : lowerCase
            ? 'lower'
            : keepCapitals && !isMeet
              ? 'upper'
              : undefined
      }
      data-check={props.check ? (checkResult ?? 'playing') : undefined}
    >
      <header class="top">
        <TapButton class="icon-btn" aria-label={t('nav.home')} onClick={onMenu}>
          <span aria-hidden="true">←</span>
        </TapButton>
        <span
          class="dots"
          role="img"
          aria-label={t('session.progress', {
            n: Math.min(index + 1, plan.length),
            total: plan.length,
          })}
        >
          {plan.map((_, i) => (
            <span
              // Dots are positions, so the index is the key.
              key={i}
              class={`dot${i < index || phase === 'end' ? ' done' : i === index ? ' on' : ''}`}
            />
          ))}
        </span>
        {phase === 'end' ? null : (
          <TapButton
            class="icon-btn"
            aria-label={t('hold.pause')}
            data-pause
            onClick={() => pause('button')}
          >
            <span aria-hidden="true">⏸️</span>
          </TapButton>
        )}
        {phase === 'end' || howTo || offer ? null : (
          <TapButton
            class="icon-btn"
            aria-label={t('howto.replay')}
            data-howto-replay
            onClick={() => {
              // How to play, any time (S22f): the round's clock stops, the round goes on after.
              playTurn.current += 1;
              promptOn.current = false;
              setSaying(undefined);
              props.stopAudio?.();
              startBreak();
              logEvent('howto', { why: 'button', round: index + 1 });
              setHowTo(true);
            }}
          >
            <span aria-hidden="true">❓</span>
          </TapButton>
        )}
        <TapButton class="icon-btn" aria-label={t('session.calm')} onClick={() => openCalm()}>
          <span aria-hidden="true">🌬️</span>
        </TapButton>
        {props.onReport && phase !== 'end' ? (
          <HoldBug
            tap={props.testMode}
            onHeld={() => {
              pause('report');
              setReporting(true);
            }}
          />
        ) : null}
        <Jar stars={stars} />
      </header>

      {props.check && phase !== 'end' ? (
        <p class="check-badge">
          <span aria-hidden="true">⭐</span> {t('check.badge')}
        </p>
      ) : null}

      {phase === 'end' ? (
        <EndScreen
          empty={plan.length === 0}
          check={checkResult}
          earned={stars - startStars}
          praise={praise}
          jarFull={fullJars(stars) > fullJars(startStars)}
          onAgain={onAgain}
          onMenu={onMenu}
          next={rested ? props.nextGame : undefined}
          onNext={props.onNextGame}
        />
      ) : howTo ? (
        <GameDemo
          game={game}
          pack={pack}
          item={demo}
          playClip={playClip}
          playSequence={playSequence}
          taught={props.taught}
          stepMs={props.demoStepMs}
          onDone={() => {
            setHowTo(false);
            if (!pausedRef.current && !calmOpen) endBreak();
            props.onHowToDone?.();
          }}
        />
      ) : offer ? (
        <LessonOffer
          onReview={() => {
            logEvent('howto', { why: 'review', round: index + 1 });
            setOffer(false);
            setHowTo(true);
          }}
          onPlay={() => setOffer(false)}
        />
      ) : meetCard ? (
        <MeetRound key={index} card={meetCard} playClip={playClip} onDone={onMeetDone} />
      ) : round ? (
        <>
          <div class="row">
            <TapButton
              aria-label={t('session.listen')}
              data-audio={heard}
              onClick={() => void play(round.clipIds.prompt)}
            >
              <span aria-hidden="true">🔊</span> {t('session.listen')}
            </TapButton>
            <TapButton
              aria-label={t('session.slow')}
              onClick={() => void play(round.clipIds.slow, slowOpts(round))}
            >
              <span aria-hidden="true">🐢</span> {t('session.slow')}
            </TapButton>
          </div>
          {heard === 'missing' && phase === 'playing' ? (
            // Never the word: in a round it is the answer (S19b, parents). The gap is logged
            // for the parents ("📱 This device"); she can tap 🔊 again.
            <p class="word-fallback" role="img" aria-label={t('session.noSound')}>
              🔇
            </p>
          ) : null}
          <fieldset
            class="game-stage"
            disabled={phase !== 'playing'}
            data-answer={SHOW_ANSWER ? round.correctId : undefined}
          >
            <View
              key={index}
              round={round}
              onAnswer={onAnswer}
              onSkip={onSkip}
              playClip={playClip}
              saying={saying}
            />
          </fieldset>
          <div class="feedback" aria-live="polite">
            {phase === 'won' ? (
              <div class="reveal">
                <span class="reveal-star pop" role="img" aria-label={t('session.star')}>
                  ⭐
                </span>
                {round.hideReveal ? (
                  <span class="p-sr">{round.revealText}</span>
                ) : (
                  <span class="reveal-word pop">
                    <ColoredWord text={round.revealText} lang="it" isVowel={italianVowel} />
                  </span>
                )}
                {round.revealNote ? <span class="reveal-note">{round.revealNote}</span> : null}
              </div>
            ) : hint ? (
              <p class="hint">
                <span class="p-sr">{t(hint.key, hint.params)}</span>
                <span class="hint-ear pop" aria-hidden="true">
                  👂
                </span>
                {hint.show?.emoji ? (
                  <span class="hint-pic" aria-hidden="true">
                    {picture(hint.show.emoji)}
                  </span>
                ) : null}
                {hint.show?.text ? (
                  <span class="hint-word" aria-hidden="true">
                    <ColoredWord text={hint.show.text} lang="it" isVowel={italianVowel} />
                  </span>
                ) : null}
              </p>
            ) : null}
            {offerCalm && phase === 'playing' ? (
              <div class="offer">
                <span>{t('session.pause')}</span>
                <TapButton onClick={() => openCalm()}>
                  <span aria-hidden="true">🌬️</span> {t('session.pauseYes')}
                </TapButton>
              </div>
            ) : null}
          </div>
        </>
      ) : null}

      {calmOpen ? (
        <Calm
          playClip={playClip}
          onClose={() => {
            setCalmOpen(false);
            setOfferCalm(false);
            if (!pausedRef.current) endBreak();
          }}
        />
      ) : null}

      {reporting && props.onReport ? (
        <PlayReport
          game={t(game.titleKey)}
          item={planned?.itemId ?? ''}
          onSave={(note) => props.onReport?.(note, roundEvent.current) ?? Promise.resolve()}
          onClose={() => setReporting(false)}
        />
      ) : null}

      {paused && !reporting ? (
        <div class="hold" role="dialog" aria-modal="true" aria-labelledby="hold-title">
          <p id="hold-title" class="hold-title">
            <span aria-hidden="true">⏸️</span> {t('hold.title')}
          </p>
          <TapButton variant="primary" class="hold-go" data-resume onClick={resume}>
            <span aria-hidden="true">▶️</span> {t('hold.resume')}
          </TapButton>
        </div>
      ) : null}
    </main>
  );
}

/** Before a session of a lesson game: the lesson again, or play (parents, 2026-12-21). */
function LessonOffer(props: { onReview: () => void; onPlay: () => void }) {
  return (
    <div class="lesson-offer" data-lesson-offer>
      <TapButton class="lesson-choice" data-lesson-review onClick={props.onReview}>
        <span aria-hidden="true">📖</span> {t('lesson.review')}
      </TapButton>
      <TapButton variant="primary" class="lesson-choice" data-lesson-play onClick={props.onPlay}>
        <span aria-hidden="true">▶️</span> {t('lesson.play')}
      </TapButton>
    </div>
  );
}

function EndScreen(props: {
  empty: boolean;
  /** The result of a check: passing unlocks new letters and words. */
  check?: 'passed' | 'notYet';
  earned: number;
  /** Praise for effort (S24): written as it is said. */
  praise?: PraiseKey;
  /** A jar filled in this session: a sticker waits on the home screen (S22e). */
  jarFull?: boolean;
  onAgain: () => void;
  onMenu: () => void;
  /** She kept guessing: this game rests, another one is offered (S22f). */
  next?: Pick<AnyGame, 'id' | 'icon' | 'titleKey'>;
  onNext?: (gameId: string) => void;
}) {
  const next = props.next;
  return (
    <div class="fin">
      <div class="pic pop" aria-hidden="true">
        {props.empty ? '🌱' : props.check === 'passed' ? '🏅' : '🎉'}
      </div>
      {props.empty ? (
        <p>{t('session.empty')}</p>
      ) : (
        <>
          <h2>{t('end.title')}</h2>
          {props.praise ? <p class="praise">{t(`praise.${props.praise}`)}</p> : null}
          {props.check ? (
            <p class="check-result">
              {t(props.check === 'passed' ? 'check.passed' : 'check.notYet')}
            </p>
          ) : null}
          <p>{t('end.stars', { n: props.earned })}</p>
          {props.jarFull ? (
            <p class="jar-full">
              <span class="pop" aria-hidden="true">
                🫙🎁{' '}
              </span>
              {t('jar.full')}
            </p>
          ) : null}
        </>
      )}
      {next && props.onNext ? (
        <button
          type="button"
          class="big next-game pop"
          data-next-game={next.id}
          onClick={() => props.onNext?.(next.id)}
        >
          <span class="ic" aria-hidden="true">
            {next.icon}
          </span>
          <span>{t('rest.offer', { game: t(next.titleKey) })}</span>
        </button>
      ) : null}
      <div class="row">
        {props.empty || props.next ? null : (
          <TapButton variant="primary" onClick={props.onAgain}>
            {t('end.again')}
          </TapButton>
        )}
        <TapButton onClick={props.onMenu}>
          {props.jarFull ? <span aria-hidden="true">🎁 </span> : null}
          {t('end.menu')}
        </TapButton>
      </div>
    </div>
  );
}
