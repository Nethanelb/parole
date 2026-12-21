/** Typed key/value settings with defaults. */
import { loadLanguage } from '@parole/content';
import {
  type CurriculumPosition,
  DEFAULT_MIX,
  type GameLevels,
  type GameSteps,
  type SchoolUnits,
  type SessionMix,
} from '@parole/core';
import { getDb, type ParoleDb } from './db';

export interface Settings {
  /** Random id for this child, made on first run (no name is stored here). */
  childId: string;
  /** Random id for this phone, made on first run. */
  deviceId: string;
  /**
   * The class stage before S20 (one of the 12 default stages). Only read to make `schoolUnits`
   * when the parents haven't ticked units yet (`getSchool`).
   */
  position: CurriculumPosition;
  /**
   * What her class has done (S20): the units the parents ticked and this week's newest. Unset
   * until they tick one: `getSchool` then derives it from `position`.
   */
  schoolUnits: SchoolRecord | undefined;
  mix: SessionMix;
  /** Word ids in her album at her last visit; stickers not in it get a "Nuovo!" badge. */
  album: string[];
  /** Result of `navigator.storage.persist()`: null if the browser can't do it, undefined before asking. */
  storagePersisted: boolean | null | undefined;
  /**
   * The audio manifest version whose clips are all in the `parole-audio-v1` cache, the
   * fingerprint of their URLs (`preload.ts`), and when. Markers without `urls` predate it.
   */
  audioPreloaded: { version: number; urls?: string; ts: number } | undefined;
  /** Stickers she picked from full star jars (S22e), oldest first: emoji. A clear keeps them. */
  prizes: string[];
  /** Full star jars already counted (core's `prizeOwed`); unset until the first look (`getPrizes`). */
  jarMark: number | undefined;
  /** Whether the last finished session went badly (core's `sessionWentBadly`). */
  lastSessionStruggled: boolean;
  /** A parent is trying the games: sessions store no attempts (no stars, no progress). */
  testMode: boolean;
  /**
   * S26d: home's rules: a due Verifica comes before any game, and her first game of the day is
   * the one she played least. On by default; parents can switch them off.
   */
  homeRules: boolean;
  /**
   * How words and letters are shown. Italian grade 1 starts with capitals (stampato
   * maiuscolo), so capitals by default; parents switch to lower case when school does.
   */
  letterCase: LetterCase;
  /**
   * The step she unlocked by passing a check ("Sfida"), a curriculum stage id. She plays at
   * the later of this and `position` (core's `playPosition`): the class stage is a floor.
   */
  unlocked: string | undefined;
  /**
   * Each game's own step (S22d, core's `GameSteps`): set when that game's Sfida is passed, with
   * the time, so only sessions since then count towards its next Sfida. A game plays at the
   * latest of the class step, `unlocked` (the shared step from before S22d) and its own.
   */
  gameSteps: GameSteps;
  /**
   * Games whose last check she didn't pass, with the step it was for: that game offers the
   * check again only after one normal session.
   */
  checkWait: Partial<Record<string, string>>;
  /**
   * The fullest each game's bar on her home screen has been at a step (0..1), so a bar never
   * moves backwards for her after a mistake.
   */
  homeBars: Partial<Record<string, { stageId: string; value: number }>>;
  /** Games whose "how to play" demo she has seen (`ChildGame.HowTo`, S19b). */
  howToSeen: string[];
  /** When the gap between the class and her became wide (core's `trackWideGap`, S22). */
  wideGapSince: number | undefined;
  /**
   * When each game was last rested because she kept guessing (S22f, ms): closed that day, one
   * level easier after it until a session that isn't weak (core's `resting`, `restEasier`).
   */
  rested: Partial<Record<string, number>>;
  /** Games with `opensAfter` that opened (S22f; read once by S22g's `openGames` migration). */
  gamesOpened: string[];
  /**
   * Her own step (S22g): the units she has shown she knows. Only a passed Verifica adds to it
   * (a parent can set it back); unset until first read, which starts it where she played then.
   */
  myStep: MyStep | undefined;
  /** Each game's level from passed Sfide (S22g, core's `GameLevels`). */
  gameLevels: GameLevels;
  /**
   * The games open on her home screen, in the order they opened (S22g, one at a time). Unset
   * until first read, which keeps the games she already does well (core's `initialOpen`).
   */
  openGames: string[] | undefined;
}

/** Her own step (S22g): units shown in a Verifica, since when, and how it last moved. */
export interface MyStep {
  units: string[];
  since: number;
  setBy: 'start' | 'verifica' | 'parent';
}

export type LetterCase = 'upper' | 'lower';

/** Core's `SchoolUnits`, with who set it and when. */
export interface SchoolRecord extends SchoolUnits {
  setBy: CurriculumPosition['setBy'];
  ts: number;
}

export type SettingKey = keyof Settings;

/** The first curriculum stage of the base pack, set by nobody yet. */
function firstStage(): CurriculumPosition {
  const [first] = loadLanguage('it')
    .curriculum.slice()
    .sort((a, b) => a.order - b.order);
  return { stageId: first?.id ?? '', setBy: 'auto', ts: 0 };
}

const DEFAULTS: { [K in Exclude<SettingKey, 'childId' | 'deviceId'>]: () => Settings[K] } = {
  position: firstStage,
  schoolUnits: () => undefined,
  mix: () => ({ ...DEFAULT_MIX }),
  album: () => [],
  storagePersisted: () => undefined,
  audioPreloaded: () => undefined,
  lastSessionStruggled: () => false,
  testMode: () => false,
  homeRules: () => true,
  letterCase: () => 'upper',
  unlocked: () => undefined,
  gameSteps: () => ({}),
  checkWait: () => ({}),
  homeBars: () => ({}),
  howToSeen: () => [],
  wideGapSince: () => undefined,
  prizes: () => [],
  jarMark: () => undefined,
  rested: () => ({}),
  gamesOpened: () => [],
  myStep: () => undefined,
  gameLevels: () => ({}),
  openGames: () => undefined,
};

function isIdKey(key: SettingKey): key is 'childId' | 'deviceId' {
  return key === 'childId' || key === 'deviceId';
}

export function createSettingsRepo(source: () => ParoleDb) {
  /** Reads an id, creating and storing it in the same transaction if it is not there yet. */
  async function ensureId(key: 'childId' | 'deviceId'): Promise<string> {
    const db = source();
    return db.transaction('rw', db.settings, async () => {
      const row = await db.settings.get(key);
      if (typeof row?.value === 'string') return row.value;
      const id = crypto.randomUUID();
      await db.settings.put({ key, value: id });
      return id;
    });
  }

  return {
    async get<K extends SettingKey>(key: K): Promise<Settings[K]> {
      if (isIdKey(key)) return (await ensureId(key)) as Settings[K];
      const row = await source().settings.get(key);
      if (row !== undefined) return row.value as Settings[K];
      return DEFAULTS[key as Exclude<SettingKey, 'childId' | 'deviceId'>]() as Settings[K];
    },

    async set<K extends Exclude<SettingKey, 'childId' | 'deviceId'>>(
      key: K,
      value: Settings[K],
    ): Promise<void> {
      await source().settings.put({ key, value });
    },

    /** Creates `childId` and `deviceId` if this is the first run; returns both. */
    async ids(): Promise<{ childId: string; deviceId: string }> {
      return { childId: await ensureId('childId'), deviceId: await ensureId('deviceId') };
    },
  };
}

export type SettingsRepo = ReturnType<typeof createSettingsRepo>;

export const settingsRepo: SettingsRepo = createSettingsRepo(getDb);
