/**
 * Tracing a letter with a finger (S26, Scrivi col dito). The letter's strokes are drawn as a
 * path; the stroke to trace now has a green start dot (and, with the full guide, an arrow). Her
 * line counts when it follows the stroke closely enough (`strokeCounts`); a wobbly line just
 * fades and she tries that stroke again: no red, nothing wrong is ever shown.
 *
 * Keyboard and screen readers: a "Fatto" button, hidden until it has focus, skips the letter
 * (an accessible alternative, not scored).
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  sampleStroke,
  scoreTrace,
  startAngle,
  strokeCounts,
  strokePath,
  type TracePoint,
  type TraceStroke,
} from '../trace/math';

/** `full`: the path, start dot and arrow; `dots`: a dotted path and the dot; `faint`: barely there. */
export type TraceGuide = 'full' | 'dots' | 'faint';

export interface TraceProps {
  strokes: readonly TraceStroke[];
  guide?: TraceGuide;
  /** Colour of a traced stroke: the letter's own (vowel or consonant colour). */
  tone?: 'vow' | 'con';
  /** Accessible name of the drawing area, e.g. "Traccia la lettera M". */
  label: string;
  /** Text of the skip button ("Fatto"). */
  skipLabel: string;
  /** A stroke was traced (`counted`) or faded. */
  onStroke?: (index: number, counted: boolean) => void;
  /** Every stroke is traced (or the demo has drawn them all). */
  onDone: () => void;
  /** Keyboard / screen-reader skip; without it there is no skip button. */
  onSkip?: () => void;
  /** How to play: the strokes draw themselves one after another, with a 👆 along them. */
  demo?: boolean;
  /** The demo's time per stroke. */
  demoStrokeMs?: number;
}

/** How long a faded line stays on screen. */
export const FADE_MS = 700;
/** A line shorter than this (box units) is a stray touch: ignored. */
export const MIN_LINE = 4;
const DEMO_TICK_MS = 40;

function lineLength(pts: readonly TracePoint[]): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as TracePoint;
    const b = pts[i] as TracePoint;
    sum += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return sum;
}

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Trace({
  strokes,
  guide = 'full',
  tone = 'con',
  label,
  skipLabel,
  onStroke,
  onDone,
  onSkip,
  demo = false,
  demoStrokeMs = 1200,
}: TraceProps) {
  const [done, setDone] = useState(0);
  const [live, setLive] = useState<TracePoint[]>([]);
  const [fading, setFading] = useState<{ id: number; d: string }[]>([]);
  const [hand, setHand] = useState<TracePoint | undefined>();
  const svg = useRef<SVGSVGElement>(null);
  const drawing = useRef<TracePoint[] | undefined>(undefined);
  const fadeId = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  // The demo: each stroke drawn along its samples (or at once with reduced motion), then done.
  useEffect(() => {
    if (!demo) return;
    let cancelled = false;
    const still = reducedMotion();
    void (async () => {
      for (const [i, stroke] of strokes.entries()) {
        const samples = sampleStroke(stroke);
        if (still) {
          await new Promise((r) => later(() => r(undefined), demoStrokeMs));
        } else {
          const ticks = Math.max(1, Math.round(demoStrokeMs / DEMO_TICK_MS));
          for (let k = 1; k <= ticks; k++) {
            await new Promise((r) => later(() => r(undefined), DEMO_TICK_MS));
            if (cancelled) return;
            const upTo = samples.slice(0, Math.ceil((samples.length * k) / ticks));
            setLive(upTo);
            setHand(upTo.at(-1));
          }
        }
        if (cancelled) return;
        setLive([]);
        setDone(i + 1);
      }
      setHand(undefined);
      onDone();
    })();
    return () => {
      cancelled = true;
    };
  }, [demo, strokes]);

  const toBox = (e: PointerEvent): TracePoint | undefined => {
    const r = svg.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return undefined;
    return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100];
  };

  const finished = done >= strokes.length;
  const onDown = (e: PointerEvent) => {
    if (demo || finished) return;
    const p = toBox(e);
    if (!p) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drawing.current = [p];
    setLive([p]);
  };
  const onMove = (e: PointerEvent) => {
    const pts = drawing.current;
    if (!pts) return;
    const p = toBox(e);
    if (!p) return;
    pts.push(p);
    setLive([...pts]);
  };
  const onUp = () => {
    const pts = drawing.current;
    drawing.current = undefined;
    setLive([]);
    const stroke = strokes[done];
    if (!pts || !stroke || lineLength(pts) < MIN_LINE) return;
    if (strokeCounts(scoreTrace(stroke, pts))) {
      const next = done + 1;
      setDone(next);
      onStroke?.(done, true);
      if (next >= strokes.length) onDone();
      return;
    }
    // A wobbly line fades away; the same stroke waits for her.
    const id = ++fadeId.current;
    setFading((f) => [...f, { id, d: strokePath(pts) }]);
    later(() => setFading((f) => f.filter((x) => x.id !== id)), FADE_MS);
    onStroke?.(done, false);
  };

  const current = strokes[done];
  const start = current?.[0];
  const angle = useMemo(() => (current ? startAngle(current) : 0), [current]);
  return (
    <div class={`p-trace p-trace--${guide}`} data-done={done} data-strokes-total={strokes.length}>
      <svg
        ref={svg}
        class="p-trace-pad"
        viewBox="0 0 100 100"
        role="img"
        aria-label={label}
        // Read by tests (a scripted trace) and the demo: the strokes in box units.
        data-strokes={JSON.stringify(strokes)}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {strokes.map((s, i) => (
          <path
            // Strokes are positions in the letter.
            key={i}
            class={`p-trace-guide${i < done ? ` done p-trace--${tone}` : i === done ? ' current' : ''}`}
            d={strokePath(s)}
          />
        ))}
        {fading.map((f) => (
          <path key={f.id} class="p-trace-ink p-trace-fade" d={f.d} />
        ))}
        {live.length > 1 ? <path class="p-trace-ink" d={strokePath(live)} /> : null}
        {start && !finished ? (
          <g class="p-trace-start">
            {guide === 'full' ? (
              <path
                class="p-trace-arrow"
                d="M0 -4 L8 0 L0 4 Z"
                transform={`translate(${start[0]} ${start[1]}) rotate(${angle}) translate(8 0)`}
              />
            ) : null}
            <circle class="p-trace-dot" cx={start[0]} cy={start[1]} r={5} />
          </g>
        ) : null}
        {hand ? (
          <text class="p-trace-hand" x={hand[0]} y={hand[1]}>
            👆
          </text>
        ) : null}
      </svg>
      {onSkip && !demo ? (
        <button type="button" class="p-tap p-trace-skip" onClick={onSkip}>
          {skipLabel}
        </button>
      ) : null}
    </div>
  );
}
