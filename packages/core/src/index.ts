/** Pure domain logic: no DOM, no storage. */
export const SUPPORTED_LANGUAGES = ['it'] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number];

export function isLanguageCode(value: string): value is LanguageCode {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export * from './adaptive';
export * from './adjust';
export * from './clips';
export * from './confusion';
export * from './curriculum';
export * from './guessing';
export * from './ladder';
export * from './lang';
export * from './mastery';
export * from './memorising';
export * from './opening';
export * from './pace';
export * from './plan';
export * from './progress';
export * from './progression';
export * from './review';
export * from './rewards';
export * from './rng';
export * from './session';
export * from './speed';
export * from './types';
export * from './units';
export * from './verifica';
