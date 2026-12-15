import type { LetterCase } from '../data';

/** Shows words and letters in capitals or lower case (`data-case` on <html>, see app.css). */
export function applyLetterCase(letterCase: LetterCase, root = document.documentElement): void {
  root.dataset.case = letterCase;
}
