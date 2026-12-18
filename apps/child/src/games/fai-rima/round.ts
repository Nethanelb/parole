/** Fai rima (port of the prototype's `rhyme`): which picture rhymes with the word? */
import type { LessonPack, Word } from '@parole/content';
import { clip, type PackWord, shuffle } from '@parole/core';
import {
  hasPicture,
  isWord,
  italianPack,
  type PictureChoice,
  pictureChoice,
  pictureOf,
  withoutPicture,
} from '../shared';
import type { Round, RoundContext } from '../types';

export interface FaiRimaRound extends Round {
  /** The word to rhyme with, shown with its picture. */
  target: PictureChoice;
  choices: PictureChoice[];
}

/** How many wrong pictures a round offers. */
export const DISTRACTORS = 2;
/** Wrong pictures at level 3. */
export const DISTRACTORS_HARD = 3;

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
 * in eligible easy words, but this keeps rounds safe) is its own answer. Level 3: 3 wrong pictures.
 */
export function buildRound(
  item: Word,
  { pack, rng, level = 1, noPicture = false }: RoundContext,
): FaiRimaRound {
  const [answer = item] = shuffle(rng, matesOf(item.id, pack));
  const n = level >= 3 ? DISTRACTORS_HARD : DISTRACTORS;
  const options = [answer, ...distractors(item, answer, pack, rng, n)];
  return {
    itemId: item.id,
    correctId: answer.id,
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: 'games.fai-rima.hint',
    hintParams: { word: item.text },
    hintShow: { text: item.text },
    // Only the word she picked (S19b: "lana rana" sounded like the wrong word was said).
    winClipIds: [clip.word(answer.id)],
    revealText: `${item.text} — ${answer.text}`,
    target: noPicture ? withoutPicture(pictureChoice(item)) : pictureChoice(item),
    choices: shuffle(rng, options)
      .map(pictureChoice)
      .map((c) => (noPicture ? withoutPicture(c) : c)),
    picture: !noPicture,
  };
}
