/**
 * Her Verifica (S22g), done with a parent: the app says a letter or a word, she types it with
 * Dettato's tiles. One try each, no hints, nothing red: whatever she types, "ok, avanti" and
 * the next one. At the end she picks an effort sticker; she never sees a score (parents do, in
 * the parent area). A pass moves her own step; a calm corner stays one tap away.
 */
import { type Attempt, clip, scoreVerifica, type VerificaResult } from '@parole/core';
import { TapButton } from '@parole/ui';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { PrizePick } from '../album/PrizePick';
import { navigate } from '../app/router';
import { player } from '../audio';
import { Calm } from '../calm/Calm';
import { addPrize, attemptsRepo } from '../data';
import { playRef } from '../games/demo/play';
import { DettatoView } from '../games/dettato/View';
import type { ClipResult, PlayClip, PlaySequence } from '../games/types';
import { t } from '../i18n';
import { logEvent } from '../log';
import { sessionPlayers } from '../session/PlayScreen';
import {
  type LoadedVerifica,
  loadVerifica,
  saveVerificaEnd,
  verificaAttempt,
  verificaRound,
} from './verifica';

/** Test builds expose the right answer (as the game runner does), for e2e. */
const SHOW_ANSWER = import.meta.env.MODE === 'test';
/** How long "ok, avanti" stays before the next round. */
export const NEXT_MS = 1200;

type Phase = 'intro' | 'playing' | 'answered' | 'end';

export function VerificaScreen() {
  const [loaded, setLoaded] = useState<LoadedVerifica | undefined>();
  useEffect(() => {
    let live = true;
    player.nextVoice();
    loadVerifica()
      .then((l) => {
        if (!live) return;
        logEvent('verifica-start', { rounds: l.rounds.length, test: l.testMode });
        setLoaded(l);
      })
      .catch((error: unknown) => {
        console.warn('[parole] could not start the Verifica', error);
        navigate({ name: 'home' });
      });
    return () => {
      live = false;
    };
  }, []);
  const players = useMemo(() => (loaded ? sessionPlayers(loaded.progress) : undefined), [loaded]);
  if (!loaded || !players) {
    return (
      <main class="screen">
        <p>{t('session.loading')}</p>
      </main>
    );
  }
  return <VerificaRunner loaded={loaded} {...players} />;
}

export interface VerificaRunnerProps {
  loaded: LoadedVerifica;
  playClip: PlayClip;
  playSequence: PlaySequence;
  now?: () => number;
  nextMs?: number;
  /** Stores an answer (default: her attempts log). */
  record?: (attempt: Attempt) => Promise<unknown>;
  /** A finished Verifica (default: a pass moves her own step, `saveVerificaEnd`). */
  onEnd?: (result: VerificaResult) => Promise<unknown>;
  /** Stores her effort sticker (default: "I miei premi"). */
  onSticker?: (sticker: string) => Promise<unknown>;
}

export function VerificaRunner({
  loaded,
  playClip,
  playSequence,
  now = Date.now,
  nextMs = NEXT_MS,
  record = (a) => attemptsRepo.add(a),
  onEnd = (r) => saveVerificaEnd(loaded.pack, loaded.positions, r),
  onSticker = addPrize,
}: VerificaRunnerProps) {
  const { pack, rounds, items, rng, known, ids, testMode } = loaded;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>(rounds.length === 0 ? 'end' : 'intro');
  const [calm, setCalm] = useState(false);
  const [picked, setPicked] = useState(false);
  const [heard, setHeard] = useState<ClipResult | undefined>();
  const done = useRef<Attempt[]>([]);
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  const startTs = useRef(now());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useRef(true);
  useEffect(
    () => () => {
      live.current = false;
      clearTimeout(timer.current);
    },
    [],
  );

  const planned = rounds[index];
  const round = useMemo(() => {
    const item = planned ? items.get(planned.itemId) : undefined;
    return item ? verificaRound(item, pack, rng, known) : undefined;
  }, [index]);

  const play = async (ref: Parameters<typeof playRef>[0]) => {
    const r = await playRef(ref, { playClip, playSequence });
    if (live.current) setHeard(r);
    return r;
  };

  // A new round: say it once (🔊 says it again).
  useEffect(() => {
    if (phase !== 'playing' || !round) return;
    startTs.current = now();
    setHeard(undefined);
    void play(round.clipIds.prompt);
  }, [index, phase === 'playing']);

  const finish = () => {
    setPhase('end');
    const result = scoreVerifica(done.current);
    logEvent('verifica-end', {
      right: `${result.right} of ${result.total}`,
      next: `${result.nextRight} of ${result.nextTotal}`,
      passed: result.passed,
    });
    if (testMode) return;
    void pending.current
      .then(() => onEnd(result))
      .then((moved) => moved && logEvent('verifica-step', { from: loaded.positions.mine.stageId }))
      .catch((error: unknown) => console.warn('[parole] could not save the Verifica', error));
  };

  const onAnswer = (answer: string) => {
    if (phase !== 'playing' || !round || !planned) return 'correct' as const;
    const draft = verificaAttempt(
      planned,
      round,
      answer,
      Math.max(0, Math.round(now() - startTs.current)),
    );
    const attempt: Attempt = {
      id: crypto.randomUUID(),
      ...ids,
      ts: now(),
      packVersion: pack.version,
      ...draft,
    };
    done.current.push(attempt);
    // Test mode (a parent trying it): nothing reaches her log.
    if (!testMode) {
      pending.current = pending.current
        .then(() => record(attempt))
        .catch((error: unknown) => console.warn('[parole] could not save attempt', error));
    }
    setPhase('answered');
    void playClip(clip.ui('ok-avanti'));
    const from = index;
    timer.current = setTimeout(() => {
      if (!live.current) return;
      if (from + 1 >= rounds.length) finish();
      else {
        setIndex(from + 1);
        setPhase('playing');
      }
    }, nextMs);
    // Never "retry": the tiles stay as she typed them, nothing turns red.
    return 'correct' as const;
  };

  const home = () => navigate({ name: 'home' });

  return (
    <main class="screen session verifica" data-phase={phase} data-round={index}>
      <header class="top">
        <TapButton class="icon-btn" aria-label={t('nav.home')} onClick={home}>
          <span aria-hidden="true">←</span>
        </TapButton>
        <span
          class="dots"
          role="img"
          aria-label={t('session.progress', {
            n: Math.min(index + 1, rounds.length),
            total: rounds.length,
          })}
        >
          {rounds.map((_, i) => (
            <span
              // Dots are positions, so the index is the key.
              key={i}
              class={`dot${i < index || phase === 'end' ? ' done' : i === index ? ' on' : ''}`}
            />
          ))}
        </span>
        <TapButton class="icon-btn" aria-label={t('session.calm')} onClick={() => setCalm(true)}>
          <span aria-hidden="true">🌬️</span>
        </TapButton>
      </header>

      {phase === 'intro' ? (
        <div class="fin verifica-intro">
          <div class="pic pop" aria-hidden="true">
            🎯
          </div>
          <h2>{t('verifica.title')}</h2>
          <p>{t('verifica.intro')}</p>
          <TapButton
            variant="primary"
            data-verifica-go
            onClick={() => {
              void playClip(clip.ui('verifica-via'));
              setPhase('playing');
            }}
          >
            <span aria-hidden="true">▶️</span> {t('verifica.go')}
          </TapButton>
        </div>
      ) : phase === 'end' ? (
        <div class="fin">
          <div class="pic pop" aria-hidden="true">
            {rounds.length === 0 ? '🌱' : '🌟'}
          </div>
          {rounds.length === 0 ? <p>{t('verifica.empty')}</p> : <h2>{t('verifica.done')}</h2>}
          {rounds.length > 0 && !picked ? (
            <PrizePick
              owned={[]}
              playClip={playClip}
              clipKey="verifica-adesivo"
              titleKey="verifica.sticker"
              later={false}
              onClose={() => setPicked(true)}
              onPick={(s) => {
                setPicked(true);
                logEvent('prize', { sticker: s, why: 'verifica' });
                if (!testMode)
                  void onSticker(s).catch((error: unknown) =>
                    console.warn('[parole] could not save the sticker', error),
                  );
              }}
            />
          ) : null}
          <div class="row">
            <TapButton variant="primary" onClick={home}>
              {t('end.menu')}
            </TapButton>
          </div>
        </div>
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
          </div>
          {heard === 'missing' ? (
            <p class="word-fallback" role="img" aria-label={t('session.noSound')}>
              🔇
            </p>
          ) : null}
          <fieldset
            class="game-stage"
            disabled={phase !== 'playing'}
            data-answer={SHOW_ANSWER ? round.correctId : undefined}
          >
            <DettatoView key={index} round={round} onAnswer={onAnswer} playClip={playClip} />
          </fieldset>
          <div class="feedback" aria-live="polite">
            {phase === 'answered' ? (
              <p class="verifica-next pop">
                <span aria-hidden="true">👍 </span>
                {t('verifica.next')}
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      {calm ? <Calm playClip={playClip} onClose={() => setCalm(false)} /> : null}
    </main>
  );
}
