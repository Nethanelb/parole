/** The pack sessions are built from: the base pack plus the parents' notebook words. */
import { type LessonPack, loadLanguage, type Word } from '@parole/content';
import { type CurriculumPosition, playPosition } from '@parole/core';
import { getDb, type NotebookWord, type ParoleDb } from './db';
import { settingsRepo } from './settings';

let base: LessonPack | undefined;

function basePack(): LessonPack {
  base ??= loadLanguage('it');
  return base;
}

/** Notebook words replace base words with the same id; the others are appended. */
export function mergeWords(baseWords: readonly Word[], local: readonly Word[]): Word[] {
  const byId = new Map(local.map((w) => [w.id, w]));
  const merged = baseWords.map((w) => byId.get(w.id) ?? w);
  const baseIds = new Set(baseWords.map((w) => w.id));
  return merged.concat(local.filter((w) => !baseIds.has(w.id)));
}

/** A notebook word as a plain pack `Word` (without what she wrote). */
function toWord({ wrote: _wrote, ...word }: NotebookWord): Word {
  return word;
}

/** Can be passed straight to core's `buildSession` as its `SessionPack`. */
export async function getActivePack(source: () => ParoleDb = getDb): Promise<LessonPack> {
  const pack = basePack();
  const local = await source().localWords.toArray();
  if (local.length === 0) return pack;
  return { ...pack, words: mergeWords(pack.words, local.map(toWord)) };
}

/** Ids of notebook words she misspelled (core's `hard`: they come up more often). */
export async function getHardWords(source: () => ParoleDb = getDb): Promise<Set<string>> {
  const local = await source().localWords.toArray();
  return new Set(local.filter((w) => w.wrote.trim() !== '').map((w) => w.id));
}

/** The stage she plays at: the later of the class stage and the step she unlocked. */
export async function getPlayPosition(pack?: LessonPack): Promise<CurriculumPosition> {
  const [position, unlocked] = await Promise.all([
    settingsRepo.get('position'),
    settingsRepo.get('unlocked'),
  ]);
  return playPosition(pack ?? basePack(), position, unlocked);
}
