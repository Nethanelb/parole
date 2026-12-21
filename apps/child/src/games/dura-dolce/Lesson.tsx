/**
 * The Dura o dolce? lesson (`lesson.ts`), shown in place of the hand demo: the first time she
 * plays, after a 7-day gap, when she asks for it (📖 before a session, ❓ during one). Each card
 * shows a start (CA), then its word (CASA + picture), then 🪨 dura: each part appears as it is
 * said. ▶️ goes on when the card has been said; 🔁 says it again. Nothing to get wrong, no timer.
 */
import { clip } from '@parole/core';
import { ColoredWord, TapButton } from '@parole/ui';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import type { HowToProps } from '../types';
import {
  cardClips,
  type LessonCard,
  type LessonSummary,
  lessonSteps,
  summaryClips,
  teachesH,
} from './steps';
import { ANSWER_ICONS } from './View';

/** Pause between the parts of a card (none in test builds, where clips are silent). */
export const LESSON_GAP_MS = import.meta.env.MODE === 'test' ? 0 : 500;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function DuraDolceLesson({ pack, playClip, onDone, taught }: HowToProps) {
  const steps = useMemo(() => lessonSteps(pack, teachesH(taught)), [pack, taught]);
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  /** How many of the step's clips have started: the parts shown so far. */
  const [said, setSaid] = useState(0);
  const [ready, setReady] = useState(false);
  const token = useRef(0);
  const step = steps[index];
  const clips = useMemo(
    () => (!step ? [] : step.kind === 'card' ? cardClips(step) : summaryClips(step)),
    [step],
  );

  useEffect(() => {
    const mine = ++token.current;
    setSaid(0);
    setReady(false);
    void (async () => {
      for (const [i, id] of clips.entries()) {
        if (i > 0) await wait(LESSON_GAP_MS);
        if (token.current !== mine) return;
        setSaid(i + 1);
        const r = await playClip(id);
        if (token.current !== mine || r === 'stopped') return;
      }
      if (token.current === mine) setReady(true);
    })();
    return () => {
      token.current += 1;
    };
  }, [index, run, clips]);

  useEffect(() => {
    if (!step) onDone();
  }, [step]);
  if (!step) return null;

  const last = index === steps.length - 1;
  return (
    <div class="howto game-dura-dolce dd-lesson" data-howto="dura-dolce" data-lesson-step={index}>
      <p class="dd-lesson-dots" aria-hidden="true">
        {steps.map((_, i) => (
          <span key={i} class={`dot${i === index ? ' on' : i < index ? ' done' : ''}`} />
        ))}
      </p>
      {step.kind === 'card' ? (
        <Card card={step} said={said} />
      ) : (
        <Summary step={step} said={said} playClip={playClip} ready={ready} />
      )}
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
            data-howto-go={last ? '' : undefined}
            data-lesson-next={last ? undefined : ''}
            aria-label={last ? t('howto.go') : t('lesson.next')}
            onClick={() => (last ? onDone() : setIndex((i) => i + 1))}
          >
            <span aria-hidden="true">▶️</span>
          </TapButton>
        ) : null}
      </div>
    </div>
  );
}

const colored = (text: string) => <ColoredWord text={text} lang="it" isVowel={italianVowel} />;
const label = (h: 'dura' | 'dolce') =>
  t(h === 'dura' ? 'games.dura-dolce.dura' : 'games.dura-dolce.dolce');

function Card({ card, said }: { card: LessonCard; said: number }) {
  const ex = card.example;
  // The parts in the order they are said: start, word (if any), dura/dolce.
  const wordAt = 2;
  const badgeAt = ex ? 3 : 2;
  return (
    <div class="dd-card" data-start={card.start}>
      <p class={`dd-big${said === 1 ? ' lit' : ''}`}>
        <span class="p-sr">{card.start}</span>
        <span aria-hidden="true">{colored(card.start)}</span>
      </p>
      {ex ? (
        <div class={`dd-example${said >= wordAt ? '' : ' waiting'}`} aria-hidden={said < wordAt}>
          <div class="pic pic-small" role="img" aria-label={ex.text}>
            {picture(ex.emoji)}
          </div>
          <p class="dd-word">
            <span class="p-sr">{ex.text}</span>
            <span aria-hidden="true">
              <span class="dd-start">{colored(ex.text.slice(0, card.start.length))}</span>
              {colored(ex.text.slice(card.start.length))}
            </span>
          </p>
        </div>
      ) : null}
      <p
        class={`dd-badge dd-${card.hardness}${said >= badgeAt ? '' : ' waiting'}`}
        aria-hidden={said < badgeAt}
      >
        <span aria-hidden="true">{ANSWER_ICONS[card.hardness]}</span> {label(card.hardness)}
      </p>
    </div>
  );
}

function Summary(props: {
  step: LessonSummary;
  said: number;
  playClip: HowToProps['playClip'];
  ready: boolean;
}) {
  const { step, said } = props;
  // Clip order: dura, its starts, dolce, its starts (`summaryClips`).
  const dolceAt = step.dura.length + 2;
  const column = (h: 'dura' | 'dolce', starts: string[], from: number) => (
    <div class={`dd-col dd-${h}${said >= from ? '' : ' waiting'}`}>
      <p class={`dd-badge${said === from ? ' lit' : ''}`}>
        <span aria-hidden="true">{ANSWER_ICONS[h]}</span> {label(h)}
      </p>
      {starts.map((s, i) => (
        <button
          key={s}
          type="button"
          class={`dd-chip${said === from + 1 + i ? ' lit' : ''}`}
          disabled={!props.ready}
          aria-label={s}
          onClick={() => void props.playClip(clip.syllable(s))}
        >
          <span aria-hidden="true">{colored(s)}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div class="dd-summary" data-summary={step.letter}>
      {column('dura', step.dura, 1)}
      {column('dolce', step.dolce, dolceAt)}
    </div>
  );
}
