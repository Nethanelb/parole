/** Design tokens and shared Preact components. Import '@parole/ui/styles.css' once per app. */
export const MIN_TAP_SIZE_PX = 56;

export { ColoredWord, type ColoredWordProps, letterKinds } from './components/ColoredWord';
export { Option, type OptionProps } from './components/Option';
export { Slots, type SlotsProps } from './components/Slots';
export { Stars, type StarsProps } from './components/Stars';
export { TapButton, type TapButtonProps } from './components/TapButton';
export { type Tile, Tiles, type TilesProps } from './components/Tiles';
export { FADE_MS, Trace, type TraceGuide, type TraceProps } from './components/Trace';
export { LOWER_STROKES, letterStrokes, UPPER_STROKES } from './trace/letters';
export {
  MIN_COVERAGE,
  MIN_ON_PATH,
  START_TOLERANCE,
  sampleStroke,
  scoreTrace,
  strokeCounts,
  TRACE_TOLERANCE,
  type TracePoint,
  type TraceScore,
  type TraceStroke,
} from './trace/math';
