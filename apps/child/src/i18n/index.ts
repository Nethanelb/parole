import en from './en.json';
import it from './it.json';

/** Every child UI string has a key in it.json; other languages must provide the same keys. */
export type MessageKey = keyof typeof it;
/** The local parent area is in English (en.json). */
export type ParentKey = keyof typeof en;

const messages: Record<MessageKey, string> = it;
const parentMessages: Record<ParentKey, string> = en;

function fill(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Translates a key; `{name}` placeholders are filled from `params`. */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  return fill(messages[key], params);
}

/** The parent area's English text, as `t`. */
export function tp(key: ParentKey, params?: Record<string, string | number>): string {
  return fill(parentMessages[key], params);
}
