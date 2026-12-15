/** Notebook words the parents type in the local parent view (until photo reading in M2). */
import { getDb, type NotebookWord, type ParoleDb } from './db';

export function createLocalWordsRepo(source: () => ParoleDb) {
  return {
    /** Oldest first is not tracked: sorted by id, which is the word. */
    async all(): Promise<NotebookWord[]> {
      return source().localWords.orderBy('id').toArray();
    },

    /** Adds the word, or replaces the notebook word with the same id. */
    async put(word: NotebookWord): Promise<void> {
      await source().localWords.put(word);
    },

    /** Removes the word from practice. Her attempts on it stay in the log. */
    async remove(id: string): Promise<void> {
      await source().localWords.delete(id);
    },
  };
}

export type LocalWordsRepo = ReturnType<typeof createLocalWordsRepo>;

export const localWordsRepo: LocalWordsRepo = createLocalWordsRepo(getDb);
