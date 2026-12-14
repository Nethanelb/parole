/** Asks the browser to keep our storage (no eviction under pressure) once, and remembers the answer. */
import { type SettingsRepo, settingsRepo } from './settings';

type StorageLike = { persist?: () => Promise<boolean> } | undefined;

/**
 * Asks on first run only; later calls return the stored answer.
 * Resolves to null when the browser has no `navigator.storage.persist`.
 */
export async function requestPersistence(
  storage: StorageLike = globalThis.navigator?.storage,
  settings: SettingsRepo = settingsRepo,
): Promise<boolean | null> {
  const known = await settings.get('storagePersisted');
  if (known !== undefined) return known;
  let result: boolean | null = null;
  if (typeof storage?.persist === 'function') {
    try {
      result = await storage.persist();
    } catch {
      result = false;
    }
  }
  await settings.set('storagePersisted', result);
  return result;
}
