/** Pure domain logic: no DOM, no storage. Real modules arrive from S06. */
export const SUPPORTED_LANGUAGES = ['it'] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number];

export function isLanguageCode(value: string): value is LanguageCode {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export { isVowel } from './letters';
