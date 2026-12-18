/**
 * What each clip id says, as SSML: `it/word/mano/slow` → "mano" at 70%, and so on.
 * `data/<lang>/pronunciation.json` (in @parole/content) can override any clip with IPA or SSML.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isBankWord, italianIpa, type LessonPack } from '@parole/content';
import { contrastForms, requiredClips, UI_CLIP_KEYS, type UiClipKey } from '@parole/core';
import { z } from 'zod';
import type { ClipKind } from './config';
import { UI_PHRASES } from './phrases';
import {
  escapeXml,
  LETTER_SOUND_RATES,
  SYLLABLE_BREAK_MS,
  sentence,
  speak,
  syllables,
  unwrapSpeak,
  word,
} from './ssml';

/** An override: `ipa` keeps the clip's speed and text (as the fallback), `ssml` replaces it all. */
export const pronunciationSchema = z.record(
  z.string().regex(/^[a-z]+\/(word|letter|syllable|sentence|ui)\/.+/),
  // `voice`: this clip's own primary voice, when the parents picked a take in another voice
  // than its kind's (S19b: PANE's syllables in Isabella HD, BO kept in Palmira).
  z.union([
    z
      .object({ ipa: z.string().min(1), voice: z.string().optional(), note: z.string().optional() })
      .strict(),
    z
      .object({
        ssml: z.string().min(1),
        voice: z.string().optional(),
        note: z.string().optional(),
      })
      .strict(),
    z.object({ voice: z.string().min(1), note: z.string().optional() }).strict(),
  ]),
);
export type Pronunciation = z.infer<typeof pronunciationSchema>;

export function pronunciationPath(lang: string): string {
  return fileURLToPath(
    new URL(`../../../packages/content/data/${lang}/pronunciation.json`, import.meta.url),
  );
}

export function readPronunciation(lang: string, path = pronunciationPath(lang)): Pronunciation {
  if (!existsSync(path)) return {};
  return pronunciationSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

/** Consonant sounds that can be held ("mmmm", "llll"); every other consonant is a stop. */
export const HOLDABLE_SOUNDS: ReadonlySet<string> = new Set(['m', 'n', 'l', 'r', 's', 'f', 'v']);

/**
 * How a letter sound is said. Every rule here was checked by ear by the parents or by
 * speech-to-text on the candidates (see docs/audio-letter-sounds.md); don't change one rule for
 * all consonants without listening again:
 * - a vowel plainly, as the vowel itself (`aː` came out as "a-a");
 * - a stop (p t b d c g q z) as its IPA alone, short: the parents confirmed P this way (#21);
 *   `pə` came out as "pa" (Italian has no schwa) and `pp` as two bursts;
 * - a holdable sound (m n l r s f v) as its IPA written three times, `lll`: one smooth held
 *   sound with no vowel. `lː` came out as "il", `lə` as "la", and plain text "llll" as
 *   separate bursts.
 * Returns IPA, or none for plain text.
 */
export function letterSound(
  ipa: string,
  letter: string,
  isVowel: boolean,
): { ipa?: string; text: string } {
  if (isVowel) return { text: letter };
  if (HOLDABLE_SOUNDS.has(ipa)) return { ipa: ipa.repeat(3), text: letter.repeat(3) };
  return { ipa, text: letter };
}

export interface ClipSource {
  id: string;
  kind: ClipKind;
  /** What a reviewer reads next to the ▶︎ button. */
  label: string;
  ssml: string;
}

function rated(inner: string, rate: number): string {
  return rate === 100 ? inner : `<prosody rate="${rate}%">${inner}</prosody>`;
}

function withIpa(ipa: string, text: string, rate: number, locale: string): string {
  return speak(
    rated(`<phoneme alphabet="ipa" ph="${escapeXml(ipa)}">${escapeXml(text)}</phoneme>`, rate),
    locale,
  );
}

/**
 * Clips said through IPA with no override (S22b): the syllables only the word bank needs and
 * the `syl` clips of bank words. Plain text made lone syllables come out as letter names
 * ("gna" → G N A, "be" in English; parents, 2026-12-18). Clips the hand-made words and the
 * letters need keep their text and the takes the parents picked. Italian only (`italianIpa`).
 */
export function autoIpaIds(pack: LessonPack): Set<string> {
  if (pack.lang !== 'it') return new Set();
  const handMade = new Set(
    requiredClips({ ...pack, words: pack.words.filter((w) => !isBankWord(w)) }),
  );
  return new Set(
    requiredClips(pack).filter(
      (id) => !handMade.has(id) && (id.includes('/syllable/') || id.endsWith('/syl')),
    ),
  );
}

/** A syllable in IPA, or in plain text when it has a Z (TS or DZ: the spelling doesn't say). */
function ipaPart(syllable: string): string {
  return syllable.includes('z')
    ? escapeXml(syllable)
    : `<phoneme alphabet="ipa" ph="${escapeXml(italianIpa(syllable))}">${escapeXml(syllable)}</phoneme>`;
}

/** The SSML of one clip id from the pack, or an error saying why there is none. */
export function clipSource(
  id: string,
  pack: LessonPack,
  overrides: Pronunciation = {},
  locale = `${pack.lang}-${pack.lang.toUpperCase()}`,
  autoIpa: ReadonlySet<string> = new Set(),
): ClipSource {
  const [lang, kind, key, variant] = id.split('/');
  if (lang !== pack.lang) throw new Error(`${id}: not a ${pack.lang} clip`);
  const fail = (why: string): never => {
    throw new Error(`${id}: ${why}`);
  };
  // What is said, how fast, and the default SSML.
  let text: string;
  let rate = 100;
  let ssml: string;
  let label: string;
  let parts: readonly string[] = [];
  switch (kind) {
    case 'word': {
      const w = pack.words.find((x) => x.id === key) ?? fail('no such word');
      text = w.text;
      if (variant === 'normal') {
        ssml = word(text, 100, locale);
        label = text;
      } else if (variant === 'slow') {
        rate = 70;
        ssml = word(text, rate, locale);
        label = `${text} (slow)`;
      } else if (variant === 'syl') {
        parts = w.syllables;
        ssml = syllables(w.syllables, locale);
        label = w.syllables.join(' · ');
      } else return fail('unknown word variant');
      break;
    }
    case 'letter': {
      const speed = variant as keyof typeof LETTER_SOUND_RATES;
      const kindOf = variant === 'name' ? 'name' : speed in LETTER_SOUND_RATES ? 'sound' : '';
      const l =
        pack.letters.find((x) => x.letter === key && x.kind === kindOf) ?? fail('no such letter');
      if (l.kind === 'name') {
        text = l.say ?? l.letter;
        ssml = word(text, 100, locale);
        label = `${l.letter.toUpperCase()} (name: ${text})`;
      } else {
        const s = letterSound(l.ipa, l.letter, pack.language.vowels.includes(l.letter));
        text = s.text;
        rate = LETTER_SOUND_RATES[speed];
        ssml = s.ipa
          ? withIpa(s.ipa, text, rate, locale)
          : speak(rated(escapeXml(text), rate), locale);
        label = `/${l.ipa}/ (sound of ${l.letter.toUpperCase()}, ${rate}%)`;
      }
      break;
    }
    case 'syllable':
      text = key ?? fail('no syllable');
      ssml = word(text, 100, locale);
      label = `${text} (syllable)`;
      break;
    case 'form': {
      // A contrast spelling (S23): "bera", "vino". Said like a word; it is never a word to learn.
      text = key ?? fail('no form');
      if (!contrastForms(pack).includes(text)) return fail('no such contrast form');
      rate = variant === 'slow' ? 70 : variant === 'normal' ? 100 : fail('unknown form variant');
      ssml = word(text, rate, locale);
      label = variant === 'slow' ? `${text} (contrast form, slow)` : `${text} (contrast form)`;
      break;
    }
    case 'sentence': {
      const s = pack.sentences.find((x) => x.id === key) ?? fail('no such sentence');
      text = s.text;
      ssml = sentence(text, locale);
      label = text;
      break;
    }
    case 'ui': {
      if (!UI_CLIP_KEYS.includes(key as UiClipKey)) return fail('unknown UI phrase');
      text =
        UI_PHRASES[pack.lang]?.[key as UiClipKey] ?? fail(`no ${pack.lang} text in phrases.ts`);
      ssml = sentence(text, locale);
      label = text;
      break;
    }
    default:
      return fail('unknown clip kind');
  }
  const o = overrides[id];
  if (!o && autoIpa.has(id)) {
    if (kind === 'syllable') ssml = speak(ipaPart(text), locale);
    else if (kind === 'word' && variant === 'syl')
      ssml = speak(parts.map(ipaPart).join(`<break time="${SYLLABLE_BREAK_MS}ms"/>`), locale);
  }
  if (o && 'ssml' in o) {
    unwrapSpeak(o.ssml); // throws if it isn't one <speak> document
    ssml = o.ssml;
  } else if (o && 'ipa' in o) {
    if (kind === 'word' && variant === 'syl') fail('use "ssml", not "ipa", for a syl clip');
    ssml = withIpa(o.ipa, text, rate, locale);
  }
  return { id, kind: kind as ClipKind, label, ssml };
}
