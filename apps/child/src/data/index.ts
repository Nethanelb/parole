/** The child app's storage API. Nothing outside `src/data/` imports Dexie or `db.ts`. */
export { type AttemptsRepo, attemptsRepo } from './attempts';
export { type ClearHistory, clearHistory, type LastClear } from './clearHistory';
export { CONFUSION_WINDOW_MS, getConfusions, type HerConfusions, letterItem } from './confusions';
export type { LogEvent, MissingClip, NotebookWord, ReportRow } from './db';
export { type EventsRepo, eventsRepo } from './events';
export { type LocalWordsRepo, localWordsRepo } from './localWords';
export { type MissingClipsRepo, missingClipsRepo } from './missingClips';
export {
  basePack,
  type ClassSchool,
  classPosition,
  type GameKind,
  getActivePack,
  getClassSchool,
  getHardWords,
  getMyStep,
  getPositions,
  getSchool,
  type Positions,
  stepOfUnits,
  unitsAfterPass,
  unitsSetBack,
  unitsUpTo,
} from './pack';
export { requestPersistence } from './persist';
export { getLearningPlan, type HerPlan } from './plan';
export { addPrize, getPrizes, type Prizes, pickPrize } from './prizes';
export { type ProgressRepo, progressRepo } from './progress';
export { type ReportsRepo, reportsRepo } from './reports';
export {
  type LetterCase,
  type MyStep,
  type SchoolRecord,
  type SettingKey,
  type Settings,
  type SettingsRepo,
  settingsRepo,
} from './settings';
