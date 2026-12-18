/**
 * Il suono della lettera (new; replaces the prototype's "La vocale giusta"): a letter's *sound*
 * plays (/m/, never the name "emme") and she picks the letter from 3. Items are the game's own
 * (`itemsFrom: 'custom'`), one per letter with a sound clip, each at the curriculum stage that
 * teaches it: core plays only letters she has reached, and previews the next stage's letters
 * after a meet round.
 *
 * Letters the voice can't say alone (every consonant: content's `bySyllables`) are heard as a
 * syllable. Rule (S19b, parents): what she hears always comes with a word that starts with it,
 * "pe … pera", "u … uva", so a sound is never left floating next to a letter it doesn't match.
 */
import type { LessonPack, Word } from '@parole/content';
import {
  byConfusion,
  type CustomItem,
  clip,
  confusableOf,
  type PackWord,
  pairKey,
  shuffle,
} from '@parole/core';
import { hasPicture, italianPack, pictureOf, SYLLABLE_SOUND_GAP_MS } from '../shared';
import type { ClipRef, MeetCard, Round, RoundContext } from '../types';

export const CHOICES = 3;
/** Choices at level 3 (she knows the letter well). */
export const CHOICES_HARD = 4;

export interface SuonoLetteraItem extends CustomItem {
  /** Lower case. */
  letter: string;
  /** The stage that teaches the letter. */
  stage: string;
  ipa: string;
  /** Said through these syllables instead of alone (content's `bySyllables`). */
  bySyllables?: readonly string[];
}

export interface SuonoLetteraRound extends Round {
  letter: string;
  /** Lower case letters, the target among them. */
  choices: string[];
}

export const itemId = (letter: string): string => `sound:${letter}`;

/** The stage whose `letters` teach `letter`, if any. */
export function letterStage(letter: string, pack: LessonPack): string | undefined {
  return pack.curriculum.find((s) => s.letters.includes(letter))?.id;
}

/** One item per letter that has a sound clip and a stage, in curriculum order. */
export function itemsFor(pack: LessonPack): SuonoLetteraItem[] {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const out: SuonoLetteraItem[] = [];
  for (const l of pack.letters) {
    if (l.kind !== 'sound') continue;
    const stage = letterStage(l.letter, pack);
    if (!stage) continue;
    const item: SuonoLetteraItem = {
      id: itemId(l.letter),
      stage,
      source: 'base',
      letter: l.letter,
      ipa: l.ipa,
    };
    if (l.bySyllables) item.bySyllables = l.bySyllables;
    out.push(item);
  }
  const rank = (i: SuonoLetteraItem) => order.get(i.stage) ?? 0;
  return out.sort((a, b) => rank(a) - rank(b) || (a.letter < b.letter ? -1 : 1));
}

/** Ignores the words: this game plays its own letter items. */
export function eligible(
  _words: readonly PackWord[],
  pack: LessonPack = italianPack,
): SuonoLetteraItem[] {
  return itemsFor(pack);
}

/** What "the sound of the letter" plays: its sound clip, or its syllables one after the other. */
export function soundOf(item: SuonoLetteraItem): ClipRef {
  return item.bySyllables
    ? { ids: item.bySyllables.map((s) => clip.syllable(s)), gapMs: SYLLABLE_SOUND_GAP_MS }
    : clip.letter(item.letter, 'sound');
}

export function findItem(id: string, pack: LessonPack): SuonoLetteraItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/**
 * `n` letters (3): the target, its confusable partner when the curriculum teaches it no later
 * than the target (the one she mixes up most with it, from `pairs`; else at random), and letters
 * taught no later than the target (so ones she knows). Never two letters with the same sound.
 */
export function choicesFor(
  item: SuonoLetteraItem,
  pack: LessonPack,
  rng: RoundContext['rng'],
  n = CHOICES,
  pairs?: RoundContext['pairs'],
) {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const upTo = order.get(item.stage) ?? 0;
  const known = itemsFor(pack).filter(
    (i) => i.letter !== item.letter && i.ipa !== item.ipa && (order.get(i.stage) ?? 0) <= upTo,
  );
  const knownLetters = new Set(known.map((i) => i.letter));
  const [partner] = byConfusion(
    item.letter,
    shuffle(
      rng,
      confusableOf(item.letter, pack.language).filter((l) => knownLetters.has(l)),
    ),
    pairs ? { pairs } : undefined,
  );
  const others = shuffle(
    rng,
    known.filter((i) => i.letter !== partner).map((i) => i.letter),
  );
  const picked = [item.letter, ...(partner ? [partner] : []), ...others].slice(0, n);
  return { partner, choices: shuffle(rng, picked) };
}

/**
 * Level 3: 4 letters instead of 3 (when she knows enough letters). After a miss the hint plays
 * the sound, then a rotating example word ("come all'inizio di lupo").
 */
export function buildRound(
  item: SuonoLetteraItem,
  { pack, rng, level = 1, pairs }: RoundContext,
): SuonoLetteraRound {
  const sound = soundOf(item);
  const { partner, choices } = choicesFor(
    item,
    pack,
    rng,
    level >= 3 ? CHOICES_HARD : CHOICES,
    pairs,
  );
  const mouth = pack.language.letterHints[item.letter];
  // The example rotates (S18c): any syllable of the letter with any picture word starting with
  // it, so no single picture becomes "the" answer. Picked last, so the choices don't depend on it.
  const [example] = shuffle(rng, soundExamples(item, pack));
  const said = example ? exampleClips(item, example) : undefined;
  const round: SuonoLetteraRound = {
    itemId: item.id,
    correctId: item.letter,
    clipIds: said ? { prompt: said.normal, slow: said.slow } : { prompt: sound, slow: sound },
    hintKey: mouth ? 'games.suono-lettera.hint' : 'hint.listenAgain',
    revealText: item.letter,
    letter: item.letter,
    choices,
  };
  if (mouth) {
    round.hintParams = { hint: mouth };
    round.revealNote = mouth;
  }
  if (example && said) {
    round.hintKey = mouth ? 'games.suono-lettera.hintWordMouth' : 'games.suono-lettera.hintWord';
    round.hintParams = { ...round.hintParams, word: example.word.text };
    round.hintShow = { emoji: pictureOf(example.word), text: exampleText(example) };
    round.hintClipIds = [said.slow];
  }
  if (partner) round.pair = pairKey(item.letter, partner);
  return round;
}

/** A sound of the letter and a word that starts with it: "pe" + pera, or (a vowel) "u" + uva. */
export interface SoundExample {
  /** The syllable heard (consonants); vowels have none: their own sound plays. */
  syllable?: string;
  word: Word;
}

const VOWEL = /[aeiouàèéìòóù]/;
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Words that start with `syllable` as she hears it: "pe" → pera, pesce; not "piuma" for "pi"
 * (an i or u before another vowel is a glide, not the syllable's vowel).
 */
function wordsStartingWith(syllable: string, words: readonly Word[]): Word[] {
  const syl = plain(syllable);
  return words.filter((w) => {
    const text = plain(w.text);
    if (!text.startsWith(syl)) return false;
    const next = text[syl.length] ?? '';
    return !(/[iu]$/.test(syl) && VOWEL.test(next));
  });
}

/**
 * Every pair she can hear for the letter: each of its syllables with each picture word that
 * starts with it (consonants), or the vowel with each of its example words.
 */
export function soundExamples(item: SuonoLetteraItem, pack: LessonPack): SoundExample[] {
  const words = exampleWords(item.letter, pack);
  if (!item.bySyllables) return words.map((word) => ({ word }));
  return item.bySyllables.flatMap((syllable) =>
    wordsStartingWith(syllable, words).map((word) => ({ syllable, word })),
  );
}

/** What the round plays: the syllable (or vowel) then the word, at normal and slow speed. */
export function exampleClips(item: SuonoLetteraItem, ex: SoundExample) {
  const sound = ex.syllable ? clip.syllable(ex.syllable) : clip.letter(item.letter, 'sound');
  const gapMs = EXAMPLE_GAP_MS;
  return {
    normal: { ids: [sound, clip.word(ex.word.id)], gapMs },
    slow: { ids: [sound, clip.word(ex.word.id, 'slow')], gapMs },
  };
}

/** "pe · pera", or "uva" for a vowel (the big letter is already on the card). */
export const exampleText = (ex: SoundExample): string =>
  ex.syllable ? `${ex.syllable} · ${ex.word.text}` : ex.word.text;

/** Pause between the sound and its word. */
export const EXAMPLE_GAP_MS = 400;

/**
 * Every example word for a letter: the picture words that start with it **and its sound**
 * (not "uovo" for U, "gelato" for G: the language's `notLetterSoundStarts`), easiest stage
 * first (ties by id).
 */
export function exampleWords(letter: string, pack: LessonPack): Word[] {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const rank = (w: Word) =>
    w.stage === null ? Number.POSITIVE_INFINITY : (order.get(w.stage) ?? 0);
  const other = (pack.language.notLetterSoundStarts ?? []).map((src) => new RegExp(src));
  const startsWithSound = (text: string) =>
    text.startsWith(letter) && !other.some((re) => re.test(text));
  return pack.words
    .filter((w) => w.source === 'base' && hasPicture(w) && startsWithSound(w.text.toLowerCase()))
    .sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1));
}

/**
 * Rule (S18c, against memorising one picture): the example word rotates. The `variant`-th meet
 * of a letter shows its `variant`-th example (L: lama, then lana, lupo…), wrapping round.
 */
export function exampleWord(letter: string, pack: LessonPack, variant = 0): Word | undefined {
  const all = exampleWords(letter, pack);
  return all.length > 0 ? all[Math.max(0, variant) % all.length] : undefined;
}

/**
 * The meet round for a new letter (S19b, parents' design): the big letter, then one row per
 * syllable with a word and its picture, "PA papà · PE pera · PI pizza". Tapping a row says the
 * syllable then the word; tapping the letter says its syllables. A vowel shows its example
 * word. The `variant`-th meet shows each syllable's `variant`-th word (rotating, S18c).
 */
export function meetCard(
  item: SuonoLetteraItem,
  pack: LessonPack,
  label: (key: 'letter' | 'word', value: string) => string,
  variant = 0,
): MeetCard {
  const sound = soundOf(item);
  const all = soundExamples(item, pack);
  const groups = item.bySyllables ?? [undefined];
  const rows = groups.flatMap((syl) => {
    const options = all.filter((e) => e.syllable === syl);
    const ex = options[Math.max(0, variant) % Math.max(1, options.length)];
    return ex ? [ex] : [];
  });
  const first = typeof sound === 'string' ? sound : (sound.ids[0] ?? '');
  const card: MeetCard = {
    titleKey: 'meet.letterTitle',
    text: item.letter,
    label: label('letter', item.letter),
    clips: { normal: first, slow: first },
    parts: rows.map((ex) => ({
      text: ex.syllable ?? ex.word.text,
      label: label('word', ex.syllable ? `${ex.syllable}, ${ex.word.text}` : ex.word.text),
      clipId: ex.syllable ? clip.syllable(ex.syllable) : clip.word(ex.word.id),
      ...(ex.syllable ? { word: ex.word.text, thenClipId: clip.word(ex.word.id) } : {}),
      emoji: pictureOf(ex.word),
    })),
  };
  // The letter says all its syllables, "pa … pe … pi"; a vowel says its sound then its word.
  if (typeof sound !== 'string') card.clips.sequence = sound.ids;
  const only = rows[0];
  if (!item.bySyllables && only) card.clips.after = clip.word(only.word.id);
  return card;
}
