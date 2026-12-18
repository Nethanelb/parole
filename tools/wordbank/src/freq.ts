/** Frequency check (S22b): which candidates a frequency list (`word count` lines) doesn't have. */
export function rareWords(candidates: readonly string[], list: string): string[] {
  const known = new Set(
    list
      .split(/\r?\n/)
      .map((l) => l.split(/\s+/)[0]?.toLowerCase() ?? '')
      .filter((w) => w.length > 0),
  );
  return [...new Set(candidates)]
    .filter((w) => !known.has(w))
    .sort((a, b) => a.localeCompare(b, 'it'));
}
