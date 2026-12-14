import { describe, expect, it } from 'vitest';
import { loadLanguage } from './load';
import { type LessonPack, languageCodeSchema, lessonPackSchema } from './schema';
import { validatePack } from './validate';

/** A fresh deep copy of the Italian base pack, safe to break. */
function fixture(): LessonPack {
  return structuredClone(loadLanguage('it'));
}

type Word = LessonPack['words'][number];

/** A word for broken fixtures, based on "mano". */
function word(over: Partial<Word>): Word {
  return { ...structuredClone(loadLanguage('it').words[0] as Word), ...over };
}

function messages(pack: LessonPack): string[] {
  return validatePack(pack).map((e) => `${e.path}: ${e.message}`);
}

describe('base pack (it)', () => {
  const pack = loadLanguage('it');

  it('loads and is valid', () => {
    expect(pack.lang).toBe('it');
    expect(validatePack(pack)).toEqual([]);
  });

  it('holds the prototype content', () => {
    // 50 BASE words + 10 only in EM/MIN/RHY + 7 correct spellings from DBL.
    expect(pack.words).toHaveLength(67);
    expect(pack.relations.minimalPairs).toHaveLength(8);
    expect(pack.relations.rhymeGroups).toHaveLength(7);
    expect(pack.relations.doubles).toHaveLength(9);
    expect(pack.sentences).toHaveLength(12);
    expect(pack.words.filter((w) => w.reviewed)).toHaveLength(50);
  });

  it('keeps the b/d/p/q letter names', () => {
    const names = pack.letters.filter((l) => l.kind === 'name');
    expect(Object.fromEntries(names.map((l) => [l.letter, l.say]))).toEqual({
      b: 'bi',
      d: 'di',
      p: 'pi',
      q: 'cu',
    });
  });

  it('validates language codes', () => {
    expect(languageCodeSchema.safeParse('xx').success).toBe(false);
  });
});

describe('validatePack catches broken content', () => {
  it('duplicate word ids', () => {
    const p = fixture();
    p.words.push(word({}));
    expect(messages(p).join()).toMatch(/duplicate word id "mano"/);
  });

  it('unresolved relation references', () => {
    const p = fixture();
    p.relations.minimalPairs.push(['mano', 'nope']);
    p.relations.rhymeGroups.push(['rana', 'ghost']);
    p.relations.doubles.push({ correct: 'missing', wrong: 'misin', emoji: '❓' });
    const all = messages(p).join('\n');
    expect(all).toMatch(/minimalPairs\[8\]: unknown word id "nope"/);
    expect(all).toMatch(/rhymeGroups\[7\]: unknown word id "ghost"/);
    expect(all).toMatch(/doubles\[9\]: unknown word id "missing"/);
  });

  it('unresolved sentence word ids', () => {
    const p = fixture();
    p.sentences[0]?.wordIds.push('drago');
    expect(messages(p).join()).toMatch(/unknown word id "drago"/);
  });

  it('syllables that do not spell the word', () => {
    const p = fixture();
    const w = p.words[0];
    if (w) w.syllables = ['ma', 'mo'];
    expect(messages(p).join()).toMatch(/syllables "ma-mo" don't spell "mano"/);
  });

  it('missing emoji', () => {
    const p = fixture();
    const w = p.words[0];
    if (w) w.emoji = '';
    const s = p.sentences[0];
    if (s) s.emoji = 'x';
    const all = messages(p).join('\n');
    expect(all).toMatch(/words\[0\] "mano": missing emoji/);
    expect(all).toMatch(/sentences\[0\] "s001": missing emoji/);
  });

  it('upper case or foreign characters', () => {
    const p = fixture();
    p.words.push(word({ id: 'Mano', text: 'Mano', syllables: ['Ma', 'no'] }));
    p.words.push(word({ id: 'maño', text: 'maño', syllables: ['ma', 'ño'] }));
    const all = messages(p).join('\n');
    expect(all).toMatch(/"Mano" must be lower case/);
    expect(all).toMatch(/"maño" has letters not in the it alphabet: ñ/);
  });

  it('duplicate minimal pairs, in either order', () => {
    const p = fixture();
    p.relations.minimalPairs.push(['sale', 'sole']);
    expect(messages(p).join()).toMatch(/duplicate minimal pair "sale" \/ "sole"/);
  });

  it('wrong shape is rejected by the schema', () => {
    const raw = structuredClone(loadLanguage('it')) as unknown as { words: { source: string }[] };
    if (raw.words[0]) raw.words[0].source = 'internet';
    expect(lessonPackSchema.safeParse(raw).success).toBe(false);
  });
});
