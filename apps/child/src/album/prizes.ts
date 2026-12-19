/**
 * The stickers she can pick from a full star jar (S22e): prizes for effort, not words, so any
 * cheerful picture will do. No star here: stars are what fills the jar.
 */
export const PRIZE_STICKERS = [
  '🦄',
  '🐬',
  '🦋',
  '🐢',
  '🦊',
  '🐼',
  '🐨',
  '🦁',
  '🐙',
  '🦉',
  '🐝',
  '🐞',
  '🦔',
  '🐧',
  '🐳',
  '🦒',
  '🐘',
  '🦜',
  '🦩',
  '🦦',
  '🐠',
  '🐿️',
  '🌈',
  '🌻',
  '🌸',
  '🍀',
  '🍓',
  '🍉',
  '🍦',
  '🧁',
  '🎈',
  '🪁',
  '⛵',
  '🚀',
  '🌙',
  '🎠',
] as const;

/** Rule: 3 stickers to pick from, ones she doesn't have yet first (`rng` in [0, 1)). */
export function prizeChoices(owned: readonly string[], rng: () => number, n = 3): string[] {
  const have = new Set(owned);
  const fresh = PRIZE_STICKERS.filter((s) => !have.has(s));
  const pool = fresh.length >= n ? fresh : [...PRIZE_STICKERS];
  const out: string[] = [];
  const left = [...pool];
  while (out.length < n && left.length > 0) {
    const [pick] = left.splice(Math.floor(rng() * left.length), 1);
    if (pick) out.push(pick);
  }
  return out;
}
