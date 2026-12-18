/**
 * `importWords`: candidates → the word-bank words, the dropped ones and the ones whose syllables
 * a person must settle (S22b). Pure: the CLI reads and writes the files.
 *
 * A word is kept when it passes every filter, the curriculum places it (a stage and a unit that
 * isn't the vowels alone) and its syllables are sure (by rule, or settled in `syllables.txt`).
 */
import { computeStage, computeUnits, type LessonPack, syllabify, type Word } from '@parole/content';
import { accentTwin, badLength, badLetters, type Drop, denied, looksForeign } from './filters';

export interface ImportInput {
  candidates: readonly string[];
  /** The pack the words go into (curriculum, units, language, hand-made words). */
  pack: Pick<LessonPack, 'curriculum' | 'units' | 'language' | 'words'>;
  deny: ReadonlySet<string>;
  /** Settled syllable splits (overrides the rule). */
  syllables: ReadonlyMap<string, readonly string[]>;
  /** Curated pictures: only where one clearly shows the word. */
  pictures: ReadonlyMap<string, string>;
  /** Words not in the frequency list: tagged `rare` for the parents' skim (not dropped). */
  rare?: ReadonlySet<string>;
  /**
   * Most bank words per unit in this batch. Within a unit, picture words come first, then
   * shorter words (easier to read first), then alphabetical; the rest wait for the next batch.
   */
  maxPerUnit?: number;
}

export interface Unsure {
  text: string;
  /** The rule's guess. */
  guess: string[];
  why: string;
}

export interface ImportResult {
  /** The bank's words, in default unit order, then alphabetical. */
  words: Word[];
  dropped: Drop[];
  unsure: Unsure[];
  /** Unit id → words of the bank whose newest unit it is (default order). */
  perUnit: Map<string, number>;
  /** Good words over a unit's `maxPerUnit`: the next batch. */
  later: { text: string; unit: string }[];
}

/** Tag on every imported word (the hand-made words have none). */
export const BANK_TAG = 'bank';
export const RARE_TAG = 'rare';

/** The unit a word counts for: the newest it needs in the default order. */
export function newestUnit(text: string, units: LessonPack['units']): string | undefined {
  return computeUnits({ text }, units).at(-1);
}

interface Kept {
  word: Word;
  unit: string;
}

export function importWords(input: ImportInput): ImportResult {
  const { pack, deny } = input;
  const lang = pack.language;
  const handMade = new Set(pack.words.map((w) => w.text));
  const order = new Map(pack.units.map((u, i) => [u.id, i]));
  const seen = new Set<string>();
  const dropped: Drop[] = [];
  const unsure: Unsure[] = [];
  const kept: Kept[] = [];
  const allTexts = new Set([...input.candidates.map((c) => c.trim()), ...handMade]);
  const pictureOwner = new Map(pack.words.filter((w) => w.emoji).map((w) => [w.emoji, w.text]));

  for (const raw of input.candidates) {
    const text = raw.trim();
    const drop = (reason: Drop['reason'], detail?: string) =>
      dropped.push({ text, reason, ...(detail ? { detail } : {}) });
    if (seen.has(text)) {
      drop('duplicate');
      continue;
    }
    seen.add(text);
    if (handMade.has(text)) {
      drop('hand-made');
      continue;
    }
    const checks: [Drop['reason'], string | undefined][] = [
      ['foreign', looksForeign(text, lang)],
      ['letters', badLetters(text, lang)],
      ['length', badLength(text)],
      ['denied', denied(text, deny)],
      ['accent-twin', accentTwin(text, allTexts)],
    ];
    const failed = checks.find(([, detail]) => detail !== undefined);
    if (failed) {
      drop(...failed);
      continue;
    }
    const stage = computeStage({ text }, pack.curriculum, lang.code);
    const unit = newestUnit(text, pack.units);
    if (stage === null || unit === undefined) {
      drop('unplaceable', 'no stage teaches all its letters and sounds');
      continue;
    }
    if (unit === pack.units[0]?.id) {
      drop('vowels-only', 'needs no consonant: would open word games at the vowels');
      continue;
    }
    const settled = input.syllables.get(text);
    let syllables: string[];
    if (settled) {
      if (settled.join('') !== text) {
        drop('unsure-syllables', `settled split "${settled.join('-')}" doesn't spell the word`);
        continue;
      }
      syllables = [...settled];
    } else {
      const r = syllabify(text);
      if (!r.certain) {
        unsure.push({ text, guess: r.syllables, why: r.why ?? '' });
        drop('unsure-syllables', `${r.syllables.join('-')}? (${r.why})`);
        continue;
      }
      syllables = r.syllables;
    }
    // A picture is used once: two words with one picture would be the same answer in a game.
    let emoji = input.pictures.get(text) ?? '';
    if (emoji && pictureOwner.has(emoji) && pictureOwner.get(emoji) !== text) emoji = '';
    if (emoji) pictureOwner.set(emoji, text);
    const tags = [BANK_TAG, ...(input.rare?.has(text) ? [RARE_TAG] : [])];
    kept.push({
      unit,
      word: {
        id: text,
        text,
        syllables,
        emoji,
        tags,
        stage,
        source: 'base',
        reviewed: false,
      },
    });
  }

  // Batch cap: picture words first, then shorter ones, per unit.
  const priority = (a: Kept, b: Kept) =>
    Number(b.word.emoji !== '') - Number(a.word.emoji !== '') ||
    [...a.word.text].length - [...b.word.text].length ||
    a.word.text.localeCompare(b.word.text, 'it');
  const max = input.maxPerUnit ?? Number.POSITIVE_INFINITY;
  const taken = new Map<string, number>();
  const batch: Kept[] = [];
  const later: ImportResult['later'] = [];
  for (const k of [...kept].sort(priority)) {
    const n = taken.get(k.unit) ?? 0;
    if (n >= max) later.push({ text: k.word.text, unit: k.unit });
    else {
      taken.set(k.unit, n + 1);
      batch.push(k);
    }
  }
  batch.sort(
    (a, b) =>
      (order.get(a.unit) ?? 0) - (order.get(b.unit) ?? 0) ||
      a.word.text.localeCompare(b.word.text, 'it'),
  );
  later.sort(
    (a, b) =>
      (order.get(a.unit) ?? 0) - (order.get(b.unit) ?? 0) || a.text.localeCompare(b.text, 'it'),
  );
  const perUnit = new Map<string, number>(pack.units.map((u) => [u.id, 0]));
  for (const k of batch) perUnit.set(k.unit, (perUnit.get(k.unit) ?? 0) + 1);
  return { words: batch.map((k) => k.word), dropped, unsure, perUnit, later };
}
