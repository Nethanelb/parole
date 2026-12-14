import it from './it.json';

/** Every child UI string has a key in it.json; other languages must provide the same keys. */
export type MessageKey = keyof typeof it;

const messages: Record<MessageKey, string> = it;

/** Translates a key; `{name}` placeholders are filled from `params`. */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const text = messages[key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
