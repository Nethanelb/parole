/**
 * SSML builders. Each returns a whole `<speak>` document in the language's locale; vendor
 * adapters add what they need around it (Azure wraps the body in `<voice>`).
 */

export const DEFAULT_LOCALE = 'it-IT';

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function speak(body: string, locale = DEFAULT_LOCALE): string {
  return `<speak xml:lang="${locale}">${body}</speak>`;
}

/** One word at a rate in percent (100 = normal). */
export function word(text: string, rate = 100, locale = DEFAULT_LOCALE): string {
  const t = escapeXml(text);
  return speak(rate === 100 ? t : `<prosody rate="${rate}%">${t}</prosody>`, locale);
}

/** The word at 70%: the `slow` clip variant. */
export function slow(text: string, locale = DEFAULT_LOCALE): string {
  return word(text, 70, locale);
}

export const SYLLABLE_BREAK_MS = 400;

/** Syllables with a 400 ms break between them: the `syl` clip variant ("ma … no"). */
export function syllables(parts: readonly string[], locale = DEFAULT_LOCALE): string {
  return speak(parts.map(escapeXml).join(`<break time="${SYLLABLE_BREAK_MS}ms"/>`), locale);
}

/**
 * Letter sounds are said at half speed: at normal speed Azure's voices gave a 0.1–0.3 s blip,
 * too short for a child to hear as "mmm" (live audition, S17). 50% is Azure's slowest rate.
 */
export const LETTER_SOUND_RATE = 50;

/**
 * A letter sound from IPA, at `LETTER_SOUND_RATE`; voices that ignore `<phoneme>` say the
 * fallback text instead. Give continuants a length mark (`mː`) to hold them longer.
 */
export function phoneme(ipa: string, fallbackText: string, locale = DEFAULT_LOCALE): string {
  return speak(
    `<prosody rate="${LETTER_SOUND_RATE}%">` +
      `<phoneme alphabet="ipa" ph="${escapeXml(ipa)}">${escapeXml(fallbackText)}</phoneme>` +
      '</prosody>',
    locale,
  );
}

export function sentence(text: string, locale = DEFAULT_LOCALE): string {
  return speak(`<s>${escapeXml(text)}</s>`, locale);
}

/** The body of a `<speak>` document and its locale (for adapters that re-wrap it). */
export function unwrapSpeak(ssml: string): { body: string; locale: string } {
  const m = /^\s*<speak(?:\s[^>]*)?>([\s\S]*)<\/speak>\s*$/.exec(ssml);
  if (!m) throw new Error('SSML must be one <speak> document');
  const locale = /xml:lang="([^"]+)"/.exec(ssml.slice(0, ssml.indexOf('>')))?.[1];
  return { body: m[1] ?? '', locale: locale ?? DEFAULT_LOCALE };
}
