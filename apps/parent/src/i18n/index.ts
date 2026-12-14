import en from './en.json';

/** Every parent UI string has a key in en.json. */
export type MessageKey = keyof typeof en;

const messages: Record<MessageKey, string> = en;

export function t(key: MessageKey): string {
  return messages[key];
}
