import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleStroke, type TracePoint, type TraceStroke } from '../trace/math';
import { Trace } from './Trace';

afterEach(cleanup);

const L: TraceStroke[] = [
  [
    [30, 10],
    [30, 90],
  ],
  [
    [30, 90],
    [74, 90],
  ],
];

/** The pad is 200 × 200 px at (0, 0): box units × 2. */
beforeEach(() => {
  vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 200,
    height: 200,
    right: 200,
    bottom: 200,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect);
});

function draw(pad: Element, pts: readonly TracePoint[]) {
  const at = (p: TracePoint) => ({ clientX: p[0] * 2, clientY: p[1] * 2, pointerId: 1 });
  fireEvent.pointerDown(pad, at(pts[0] as TracePoint));
  for (const p of pts.slice(1)) fireEvent.pointerMove(pad, at(p));
  fireEvent.pointerUp(pad, at(pts.at(-1) as TracePoint));
}

describe('<Trace> (S26)', () => {
  it('traces stroke by stroke, then is done', () => {
    const onStroke = vi.fn();
    const onDone = vi.fn();
    const { container } = render(
      <Trace
        strokes={L}
        label="Traccia la lettera L"
        skipLabel="Fatto"
        onStroke={onStroke}
        onDone={onDone}
      />,
    );
    const pad = screen.getByRole('img', { name: 'Traccia la lettera L' });
    expect(JSON.parse(pad.getAttribute('data-strokes') ?? '')).toEqual(L);
    // The current stroke's start dot is at its start.
    expect(container.querySelector('.p-trace-dot')?.getAttribute('cx')).toBe('30');
    draw(pad, sampleStroke(L[0] as TraceStroke, 4));
    expect(onStroke).toHaveBeenLastCalledWith(0, true);
    expect(container.querySelector('.p-trace')?.getAttribute('data-done')).toBe('1');
    expect(onDone).not.toHaveBeenCalled();
    draw(pad, sampleStroke(L[1] as TraceStroke, 4));
    expect(onStroke).toHaveBeenLastCalledWith(1, true);
    expect(onDone).toHaveBeenCalledOnce();
    expect(container.querySelector('.p-trace-dot')).toBeNull();
  });

  it('a wobbly line fades (never red) and the same stroke waits', () => {
    const onStroke = vi.fn();
    const { container } = render(
      <Trace strokes={L} label="L" skipLabel="Fatto" onStroke={onStroke} onDone={() => {}} />,
    );
    const pad = screen.getByRole('img', { name: 'L' });
    draw(
      pad,
      sampleStroke(
        [
          [80, 10],
          [80, 90],
        ],
        4,
      ),
    );
    expect(onStroke).toHaveBeenLastCalledWith(0, false);
    expect(container.querySelector('.p-trace-fade')).not.toBeNull();
    expect(container.querySelector('.p-trace')?.getAttribute('data-done')).toBe('0');
  });

  it('ignores a stray touch', () => {
    const onStroke = vi.fn();
    render(<Trace strokes={L} label="L" skipLabel="Fatto" onStroke={onStroke} onDone={() => {}} />);
    draw(screen.getByRole('img', { name: 'L' }), [
      [30, 10],
      [31, 11],
    ]);
    expect(onStroke).not.toHaveBeenCalled();
  });

  it('has a "Fatto" skip for keyboard and screen readers', () => {
    const onSkip = vi.fn();
    render(<Trace strokes={L} label="L" skipLabel="Fatto" onDone={() => {}} onSkip={onSkip} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fatto' }));
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('the dotted guides have no arrow; the full guide has one', () => {
    const { container, rerender } = render(
      <Trace strokes={L} label="L" skipLabel="Fatto" onDone={() => {}} />,
    );
    expect(container.querySelector('.p-trace-arrow')).not.toBeNull();
    rerender(<Trace strokes={L} guide="dots" label="L" skipLabel="Fatto" onDone={() => {}} />);
    expect(container.querySelector('.p-trace-arrow')).toBeNull();
    expect(container.querySelector('.p-trace--dots .p-trace-dot')).not.toBeNull();
  });

  it('the demo draws every stroke itself, then is done', async () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { container } = render(
      <Trace strokes={L} label="L" skipLabel="Fatto" onDone={onDone} demo demoStrokeMs={200} />,
    );
    expect(screen.queryByRole('button', { name: 'Fatto' })).toBeNull();
    await vi.advanceTimersByTimeAsync(500);
    expect(onDone).toHaveBeenCalledOnce();
    expect(container.querySelector('.p-trace')?.getAttribute('data-done')).toBe('2');
    vi.useRealTimers();
  });
});
