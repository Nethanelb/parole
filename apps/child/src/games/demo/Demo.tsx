/**
 * How to play, for every game (S22f, parents: "a guided instruction on how to play"): a hand
 * plays one round of the game's own view, with its sound, and nothing to read (she sees what she
 * hears). Then ▶️ glows: her turn. 🔁 shows it again. A game with its own `HowTo` (Batti le
 * sillabe) shows that instead.
 */
import type { LessonPack } from '@parole/content';
import { createRng } from '@parole/core';
import { ColoredWord, TapButton } from '@parole/ui';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import type { AnswerOutcome, AnyGame, ClipResult, PlayClip, PlaySequence } from '../types';
import { playRef, sequenceOf } from './play';

/** The demo round is always the same for an item. */
export const DEMO_SEED = 2219;
/** The hand's pace: a pause, its move to the target, then the tap. */
export const DEMO_STEP_MS = 700;

export interface GameDemoProps {
  game: AnyGame;
  pack: LessonPack;
  /** The demo's item (`demoItem`): undefined if the game has nothing to show. */
  item: unknown;
  playClip: PlayClip;
  playSequence?: PlaySequence;
  onDone: () => void;
  /** Units reached at the game's step, for a lesson that grows with them. */
  taught?: ReadonlySet<string>;
  /** Tests: a faster hand. */
  stepMs?: number;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function GameDemo(props: GameDemoProps) {
  const { game, pack, playClip, onDone, taught } = props;
  if (game.HowTo)
    return <game.HowTo pack={pack} playClip={playClip} onDone={onDone} taught={taught} />;
  return <HandDemo {...props} />;
}

function HandDemo({ game, pack, item, playClip, playSequence, onDone, stepMs }: GameDemoProps) {
  const step = stepMs ?? DEMO_STEP_MS;
  const round = useMemo(
    () => (item ? game.buildRound(item, { pack, rng: createRng(DEMO_SEED), level: 1 }) : undefined),
    [game, item],
  );
  const seq = useMemo(() => playSequence ?? sequenceOf(playClip), [playSequence, playClip]);
  const [run, setRun] = useState(0);
  const [hand, setHand] = useState<{ x: number; y: number; tap: boolean } | undefined>();
  const [saying, setSaying] = useState<number | undefined>();
  const [won, setWon] = useState(false);
  const [ready, setReady] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const token = useRef(0);
  const winSound = useRef<Promise<unknown>>(Promise.resolve());

  const play = (ref: Parameters<typeof playRef>[0], mine: number): Promise<ClipResult> =>
    playRef(ref, {
      playClip,
      playSequence: seq,
      onSaying: (i) => {
        if (token.current === mine) setSaying(i);
      },
      cancelled: () => token.current !== mine,
    });

  useEffect(() => {
    if (!round) return;
    const mine = ++token.current;
    const live = () => token.current === mine;
    setWon(false);
    setReady(false);
    setHand(undefined);
    winSound.current = Promise.resolve();
    void (async () => {
      if (round.autoPlay !== false) await play(round.clipIds.prompt, mine);
      for (const selector of game.demoTaps?.(round) ?? []) {
        await wait(step);
        if (!live()) return;
        const el = stage.current?.querySelector<HTMLElement>(selector);
        const box = stage.current?.getBoundingClientRect();
        if (!el || !box) break;
        const r = el.getBoundingClientRect();
        const at = { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
        setHand({ ...at, tap: false });
        await wait(step * 1.5);
        if (!live()) return;
        setHand({ ...at, tap: true });
        el.click();
        await wait(step / 2);
      }
      await winSound.current;
      if (!live()) return;
      setHand(undefined);
      setReady(true);
    })();
    return () => {
      token.current += 1;
    };
  }, [run, round]);

  useEffect(() => {
    if (!round) onDone();
  }, [round]);
  if (!round) return null;

  const onAnswer = (choiceId: string): AnswerOutcome => {
    if (choiceId !== round.correctId) return 'retry';
    setWon(true);
    const mine = token.current;
    const refs = round.winClipIds?.length ? round.winClipIds : [round.clipIds.prompt];
    winSound.current = (async () => {
      for (const ref of refs) {
        const r = await play(ref, mine);
        if (r === 'stopped' || r === 'blocked') return;
      }
    })();
    return 'correct';
  };

  const View = game.View;
  return (
    <div class="howto howto-demo" data-howto={game.id}>
      <p class="game-question">
        <span aria-hidden="true">👀 </span>
        {t('howto.title')}
      </p>
      <div class="howto-stage" ref={stage}>
        <View key={run} round={round} onAnswer={onAnswer} playClip={playClip} saying={saying} />
        {hand ? (
          <span
            class={`howto-hand${hand.tap ? ' tap' : ''}`}
            style={{ left: `${hand.x}px`, top: `${hand.y}px` }}
            aria-hidden="true"
          >
            👆
          </span>
        ) : null}
      </div>
      <div class="feedback">
        {won ? (
          <div class="reveal">
            <span class="reveal-star pop" aria-hidden="true">
              ⭐
            </span>
            <span class="reveal-word pop" aria-hidden="true">
              <ColoredWord text={round.revealText} lang="it" isVowel={italianVowel} />
            </span>
          </div>
        ) : null}
      </div>
      <div class="row howto-row">
        <TapButton
          class="icon-btn"
          aria-label={t('howto.again')}
          onClick={() => setRun((n) => n + 1)}
        >
          <span aria-hidden="true">🔁</span>
        </TapButton>
        {ready ? (
          <TapButton
            variant="primary"
            class="howto-start"
            data-howto-go
            aria-label={t('howto.go')}
            onClick={onDone}
          >
            <span aria-hidden="true">▶️</span>
          </TapButton>
        ) : null}
      </div>
    </div>
  );
}
