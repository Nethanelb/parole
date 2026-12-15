/** Turns the notebook-word form into a `NotebookWord`, or says what is wrong. */
import { type CurriculumStage, computeStage } from '@parole/content';
import type { NotebookWord } from '../data';

/** A short list of pictures to choose from (no emoji keyboard needed). */
export const EMOJI_CHOICES = [
  '🐱',
  '🐶',
  '🐭',
  '🐟',
  '🐦',
  '🌳',
  '🌸',
  '☀️',
  '🌙',
  '⭐',
  '🏠',
  '🚗',
  '⚽',
  '🎈',
  '🍎',
  '🍕',
  '📚',
  '✏️',
  '👋',
  '❤️',
] as const;

export interface NotebookForm {
  word: string;
  syllables: string;
  emoji: string;
  wrote: string;
}

export type NotebookResult =
  { ok: true; word: NotebookWord } | { ok: false; error: 'badWord' | 'badSyllables' };

const LETTERS = /^[a-zàèéìíòóùú]{2,12}$/;

export function toNotebookWord(
  form: NotebookForm,
  curriculum: readonly CurriculumStage[],
): NotebookResult {
  const text = form.word.trim().toLowerCase();
  if (!LETTERS.test(text)) return { ok: false, error: 'badWord' };
  const syllables = form.syllables
    .toLowerCase()
    .split(/[-·\s]+/)
    .filter(Boolean);
  if (syllables.join('') !== text) return { ok: false, error: 'badSyllables' };
  return {
    ok: true,
    word: {
      id: text,
      text,
      syllables,
      emoji: form.emoji,
      tags: ['notebook'],
      stage: computeStage({ text }, curriculum),
      source: 'notebook',
      // The parents typed and checked it themselves.
      reviewed: true,
      wrote: form.wrote.trim().toLowerCase(),
    },
  };
}
