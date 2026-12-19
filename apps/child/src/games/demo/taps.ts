/**
 * What the demo's hand taps (S22f): CSS selectors inside the game's view, in order, looked up
 * at tap time (a used tile is disabled, so the next equal tile is found).
 */

/** A CSS string literal (JSON's escaping is valid CSS for these labels). */
const str = (s: string) => JSON.stringify(s);

/** The `Option` button with this accessible name. */
export const optionLabeled = (label: string): string => `.p-option[aria-label=${str(label)}]`;

/** The first unused tile with this accessible name (Costruisci, Dettato). */
export const tileLabeled = (label: string): string =>
  `.p-tile[aria-label=${str(label)}]:not(:disabled)`;

/** The right choice of a round whose choices have an id and a label (pictures, words). */
export function correctLabeled(round: {
  correctId: string;
  choices: readonly { id: string; label: string }[];
}): string[] {
  const c = round.choices.find((x) => x.id === round.correctId);
  return c ? [optionLabeled(c.label)] : [];
}
