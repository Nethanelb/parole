/**
 * Fai rima: which picture rhymes with the word? Listening only (S22f, parents: she couldn't
 * read "Chi fa rima con …?" and was guessing): pictures, no written words; the word and then
 * each choice are said in turn while its picture lights up. 2 choices at level 1, 3 from level 2.
 */
import type { LessonPack, Word } from '@parole/content';
import { clip, type PackWord, shuffle } from '@parole/core';
import {
  hasPicture,
  isWord,
  italianPack,
  type PictureChoice,
  pictureChoice,
  pictureOf,
} from '../shared';
import type { Round, RoundContext } from '../types';

export interface FaiRimaRound extends Round {
  /** The word to rhyme with, shown as its picture (`label` is for screen readers only). */
  target: PictureChoice;
  /** In the order they are said, after the target. */
  choices: PictureChoice[];
  /** Shown after a win: both words with the ending they share (the demo shows it too). */
  rhyme: { target: string; answer: string; ending: string };
}

/** Wrong pictures at level 1: one rhyme, one not. */
export const DISTRACTORS = 1;
/** Wrong pictures from level 2. */
export const DISTRACTORS_HARD = 2;
/** The pause between the words of the prompt, so each picture has its moment. */
export const SAY_GAP_MS = 600;

/** The ending two words share (letters from the end), e.g. rana, lana → "ana". */
export function sharedEnding(a: string, b: string): string {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  let n = 0;
  while (n < x.length && n < y.length && x[x.length - 1 - n] === y[y.length - 1 - n]) n += 1;
  return x.slice(x.length - n);
}

/** Words that end the same way (last 3 letters) sound like a rhyme, even across groups. */
export const rhymeEnding = (w: Word): string => w.text.toLowerCase().slice(-3);

function wordsById(pack: LessonPack): Map<string, Word> {
  return new Map(pack.words.map((w) => [w.id, w]));
}

/**
 * The other words of `wordId`'s rhyme groups that have a picture, not the same picture as its
 * own (related forms can share a pictogram, S22c: two equal pictures would give no choice).
 */
export function matesOf(wordId: string, pack: LessonPack): Word[] {
  const byId = wordsById(pack);
  const own = byId.get(wordId);
  const ids = new Set(pack.relations.rhymeGroups.filter((g) => g.includes(wordId)).flat());
  ids.delete(wordId);
  return [...ids]
    .map((id) => byId.get(id))
    .filter(
      (w): w is Word =>
        !!w && hasPicture(w) && (own === undefined || pictureOf(w) !== pictureOf(own)),
    );
}

/** Words with a picture that have at least one rhyme mate with a picture. */
export function eligible(items: readonly PackWord[], pack: LessonPack = italianPack): PackWord[] {
  return items.filter((w) => isWord(w) && hasPicture(w) && matesOf(w.id, pack).length > 0);
}

/**
 * Pictures that don't rhyme with `item`: words from other rhyme groups first (as the prototype),
 * then any other picture; never one ending like the word, never a picture already used.
 */
function distractors(
  item: Word,
  answer: Word,
  pack: LessonPack,
  rng: RoundContext['rng'],
  n: number,
) {
  const byId = wordsById(pack);
  const own = new Set(pack.relations.rhymeGroups.filter((g) => g.includes(item.id)).flat());
  own.add(item.id);
  const ending = rhymeEnding(item);
  const fits = (w: Word | undefined): w is Word =>
    !!w && !own.has(w.id) && hasPicture(w) && rhymeEnding(w) !== ending;
  const grouped = shuffle(
    rng,
    pack.relations.rhymeGroups
      .flat()
      .map((id) => byId.get(id))
      .filter(fits),
  );
  const others = shuffle(rng, pack.words.filter(fits));
  const out: Word[] = [];
  const emojis = new Set([pictureOf(item), pictureOf(answer)]);
  for (const w of [...grouped, ...others]) {
    if (out.length >= n) break;
    if (emojis.has(pictureOf(w))) continue;
    emojis.add(pictureOf(w));
    out.push(w);
  }
  return out;
}

/**
 * The rng picks the rhyme among the word's mates. A word with no mate (the runner only brings
 * in eligible easy words, but this keeps rounds safe) is its own answer. Pictures always show,
 * even in a Sfida (`noPicture`): in a listening game the picture is how she answers.
 */
export function buildRound(item: Word, { pack, rng, level = 1 }: RoundContext): FaiRimaRound {
  const [answer = item] = shuffle(rng, matesOf(item.id, pack));
  const n = level >= 2 ? DISTRACTORS_HARD : DISTRACTORS;
  const options = shuffle(rng, [answer, ...distractors(item, answer, pack, rng, n)]);
  const said = (variant: 'normal' | 'slow') => ({
    ids: [clip.word(item.id, variant), ...options.map((w) => clip.word(w.id, variant))],
    gapMs: SAY_GAP_MS,
    follow: true,
  });
  return {
    itemId: item.id,
    correctId: answer.id,
    clipIds: { prompt: said('normal'), slow: said('slow') },
    hintKey: 'games.fai-rima.hint',
    hintParams: { word: item.text },
    // A picture, never a word to read (S19b).
    hintShow: { emoji: pictureOf(item) },
    // Only the word she picked (S19b: "lana rana" sounded like the wrong word was said).
    winClipIds: [clip.word(answer.id)],
    revealText: `${item.text} — ${answer.text}`,
    target: pictureChoice(item),
    choices: options.map(pictureChoice),
    rhyme: { target: item.text, answer: answer.text, ending: sharedEnding(item.text, answer.text) },
    picture: true,
  };
}
