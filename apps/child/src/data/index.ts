/** The child app's storage API. Nothing outside `src/data/` imports Dexie or `db.ts`. */
export { type AttemptsRepo, attemptsRepo } from './attempts';
export { type ClearHistory, clearHistory, type LastClear } from './clearHistory';
export type { MissingClip, NotebookWord } from './db';
export { type LocalWordsRepo, localWordsRepo } from './localWords';
export { type MissingClipsRepo, missingClipsRepo } from './missingClips';
export { getActivePack, getHardWords, getPlayPosition } from './pack';
export { requestPersistence } from './persist';
export { type ProgressRepo, progressRepo } from './progress';
export {
  type LetterCase,
  type SettingKey,
  type Settings,
  type SettingsRepo,
  settingsRepo,
} from './settings';
