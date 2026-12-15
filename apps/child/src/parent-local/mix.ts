/** The practice mix as 3 linked percentages that always add up to 100. */
import type { SessionMix } from '@parole/core';

export type MixKey = keyof SessionMix;
export type MixPercent = Record<MixKey, number>;

export const MIX_KEYS: readonly MixKey[] = ['current', 'review', 'preview'];

export const MIX_PRESETS = {
  ripasso: { current: 70, review: 30, preview: 0 },
  bilanciato: { current: 50, review: 30, preview: 20 },
  avanti: { current: 40, review: 25, preview: 35 },
} as const satisfies Record<string, MixPercent>;

export type PresetId = keyof typeof MIX_PRESETS;

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** Whole percentages adding up to 100 (core's mix doesn't have to add up to 1). */
export function toPercent(mix: SessionMix): MixPercent {
  const sum = mix.current + mix.review + mix.preview;
  if (sum <= 0) return { ...MIX_PRESETS.bilanciato };
  const review = Math.round((mix.review / sum) * 100);
  const preview = Math.round((mix.preview / sum) * 100);
  return { current: 100 - review - preview, review, preview };
}

export function toMix(p: MixPercent): SessionMix {
  return { current: p.current / 100, review: p.review / 100, preview: p.preview / 100 };
}

/**
 * Sets one slider and moves the other two so the total stays 100. They share what is left in
 * proportion to their old values (equally if both were 0).
 */
export function setShare(p: MixPercent, key: MixKey, value: number): MixPercent {
  const v = clamp(value);
  const [a, b] = MIX_KEYS.filter((k) => k !== key) as [MixKey, MixKey];
  const left = 100 - v;
  const old = p[a] + p[b];
  const na = old > 0 ? Math.round((left * p[a]) / old) : Math.round(left / 2);
  return { [key]: v, [a]: na, [b]: left - na } as MixPercent;
}

/** The preset the mix matches, if any. */
export function presetOf(p: MixPercent): PresetId | undefined {
  return (Object.keys(MIX_PRESETS) as PresetId[]).find((id) =>
    MIX_KEYS.every((k) => MIX_PRESETS[id][k] === p[k]),
  );
}
