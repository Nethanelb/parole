import { describe, expect, it } from 'vitest';
import { samplePack } from './bank';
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

  it('has a letter sound with IPA for every letter the curriculum teaches (h is silent)', () => {
    const sounds = new Map(
      pack.letters.filter((l) => l.kind === 'sound').map((l) => [l.letter, l.ipa]),
    );
    const taught = pack.curriculum.flatMap((s) => s.letters).filter((l) => l !== 'h');
    expect(taught).toHaveLength(20);
    for (const l of taught) expect(sounds.get(l), l).toBeTruthy();
    // No two letters share a sound (c is /k/, q stands for its /kw/).
    expect(new Set(sounds.values()).size).toBe(sounds.size);
  });

  it('holds the prototype content, the S05 bank and the S22b word bank', () => {
    // 67 prototype words (50 reviewed) + 82 added in S05, then the generated bank (tag `bank`).
    const handMade = pack.words.filter((w) => !w.tags.includes('bank'));
    expect(handMade).toHaveLength(149);
    expect(handMade.filter((w) => w.reviewed)).toHaveLength(50);
    expect(pack.words.length).toBeGreaterThanOrEqual(900);
    expect(pack.words.slice(0, 149)).toEqual(handMade);
    expect(pack.relations.minimalPairs).toHaveLength(16);
    expect(pack.relations.rhymeGroups).toHaveLength(15);
    expect(pack.relations.doubles).toHaveLength(16);
    expect(pack.sentences).toHaveLength(31);
    expect(pack.curriculum.map((s) => s.id)).toEqual([
      'vowels',
      'm-p-l',
      's-t-n',
      'r-d-f-v-b',
      'c-g-hard',
      'c-g-soft',
      'ch-gh',
      'z-q',
      'doubles',
      'gn-gl-sc',
      'clusters',
      'sentences',
    ]);
  });

  it('has at least 10 words per stage from 2 to 11, and 2 sentences from 4 to 11', () => {
    const ordered = [...pack.curriculum].sort((a, b) => a.order - b.order);
    for (const st of ordered.slice(1, 11)) {
      expect(pack.words.filter((w) => w.stage === st.id).length, st.id).toBeGreaterThanOrEqual(10);
    }
    for (const st of ordered.slice(3, 11)) {
      expect(pack.sentences.filter((s) => s.stage === st.id).length, st.id).toBeGreaterThanOrEqual(
        2,
      );
    }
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
  it('a pictogram on a word that has an emoji; one pictogram may serve two words (S22c)', () => {
    const p = fixture();
    p.words.push(word({ id: 'x1', text: 'mani', syllables: ['ma', 'ni'], pictogram: 7 }));
    p.words.push(
      word({ id: 'x2', text: 'mano', syllables: ['ma', 'no'], emoji: '', pictogram: 7 }),
    );
    const all = messages(p).join('\n');
    expect(all).toMatch(/"x1": has both an emoji and a pictogram/);
    expect(all).not.toMatch(/pictogram 7/);
  });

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
    expect(all).toMatch(/minimalPairs\[\d+\]: unknown word id "nope"/);
    expect(all).toMatch(/rhymeGroups\[\d+\]: unknown word id "ghost"/);
    expect(all).toMatch(/doubles\[\d+\]: unknown word id "missing"/);
  });

  it('Italian pair kinds and contrast pairs (S23)', () => {
    const pack = loadLanguage('it');
    expect(pack.language.confusionKinds['B/P']).toBe('voicing');
    expect(pack.language.confusionKinds['B/D']).toBe('mirror');
    // Every voicing pair has real-word contrast pairs (C/G has only 2 in the bank).
    for (const pair of ['B/P', 'D/T', 'F/V', 'C/G'])
      expect(pack.relations.contrasts.filter((c) => c.pair === pair).length).toBeGreaterThan(1);
  });

  it('bad contrast pairs and pair kinds', () => {
    const p = fixture();
    p.language.confusionKinds = { 'B/P': 'voicing', 'N/M': 'other', 'M/N': 'other' };
    p.relations.contrasts.push(
      { pair: 'B/P', words: ['mano', 'luna'] },
      { pair: 'M/N', words: ['mano', 'mano'] },
      { pair: 'B/P', words: ['pipo', 'bipo'] },
    );
    const all = messages(p).join('\n');
    expect(all).toMatch(/confusionKinds "N\/M": write it "M\/N"/);
    expect(all).toMatch(/"mano \/ luna": must differ by one letter of the pair B\/P/);
    expect(all).toMatch(/"mano \/ mano": "M\/N" is not a voicing pair/);
    expect(all).toMatch(/"pipo \/ bipo": not pack words: pipo, bipo \(real words only\)/);
  });

  it('unresolved sentence word ids', () => {
    const p = fixture();
    p.sentences[0]?.wordIds.push('dragone');
    expect(messages(p).join()).toMatch(/unknown word id "dragone"/);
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
    if (w) w.emoji = 'x';
    const s = p.sentences[0];
    if (s) s.emoji = 'x';
    const all = messages(p).join('\n');
    expect(all).toMatch(/words\[0\] "mano": missing emoji/);
    expect(all).toMatch(/sentences\[0\] "s001": missing emoji/);
  });

  it('a word may have no picture (better none than a wrong one)', () => {
    const p = fixture();
    const w = p.words[0];
    if (w) w.emoji = '';
    expect(messages(p).join('\n')).not.toMatch(/missing emoji/);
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

  it('a stored stage that differs from the computed one', () => {
    const p = fixture();
    const w = p.words[0];
    if (w) w.stage = 'm-p-l';
    expect(messages(p).join()).toMatch(/words\[0\] "mano": stage is "m-p-l" but should be "s-t-n"/);
  });

  it('a word no stage can teach', () => {
    const p = fixture();
    p.words.push(word({ id: 'kiwi', text: 'kiwi', syllables: ['ki', 'wi'], stage: null }));
    expect(messages(p).join()).toMatch(/"kiwi": can't be staged: no stage teaches k w/);
  });

  it('a sentence with a word from a later stage', () => {
    const p = fixture();
    const s = p.sentences.find((x) => x.stage === 'r-d-f-v-b');
    if (!s) throw new Error('no stage-4 sentence');
    s.text = `${s.text} e il gatto`;
    s.wordIds.push('gatto');
    const all = messages(p).join('\n');
    expect(all).toMatch(/word "gatto" \(stage "doubles"\) comes after the sentence's stage/);
    expect(all).toMatch(/should be "doubles"/);
  });

  it('Leggo e capisco: every sentence has a question, a nonsense twin for most', () => {
    const sentences = loadLanguage('it').sentences;
    for (const s of sentences) expect(s.questions?.length ?? 0, s.id).toBeGreaterThan(0);
    expect(sentences.filter((s) => s.nonsense).length).toBeGreaterThan(sentences.length / 2);
  });

  it('Leggo e capisco: the answer is in the sentence, the wrong ones are not', () => {
    const p = fixture();
    const s = p.sentences.find((x) => x.id === 's013'); // Il topo vede la luna
    if (!s) throw new Error('no s013');
    s.questions = [{ q: 'Chi vede la luna?', answer: 'Il lupo', wrong: ['La luna', 'La rana'] }];
    const all = messages(p).join('\n');
    expect(all).toMatch(/s013"\.questions\[0\]: answer "Il lupo" is not in the text/);
    expect(all).toMatch(/s013"\.questions\[0\]: wrong answer "La luna" is in the text/);
    s.questions = [{ q: 'Chi vede la luna?', answer: 'Il topo', wrong: ['La rana', 'la  rana'] }];
    expect(messages(p).join('\n')).toMatch(/the answers must all differ/);
    s.questions = [{ q: 'Chi vede la luna?', answer: 'Il topo', wrong: ['La rana', 'Il lupo'] }];
    s.nonsense = 'il topo vede la luna';
    expect(messages(p).join('\n')).toMatch(/s013"\.nonsense: is the sentence itself/);
  });

  it('Leggo e capisco: answers and the nonsense twin are readable at the sentence stage', () => {
    const p = fixture();
    const s = p.sentences.find((x) => x.id === 's013');
    if (!s) throw new Error('no s013');
    s.questions = [{ q: 'Chi vede la luna?', answer: 'Il topo', wrong: ['Il gatto', 'La rana'] }];
    s.nonsense = 'La luna vede la mucca';
    const all = messages(p).join('\n');
    expect(all).toMatch(/s013"\.questions\[0\]: "Il gatto" is readable only at "doubles"/);
    expect(all).toMatch(/s013"\.nonsense: "La luna vede la mucca" is readable only at "doubles"/);
  });

  it('a stage with too few words or sentences', () => {
    const p = fixture();
    p.words = p.words.filter((w) => w.stage !== 'z-q');
    p.sentences = p.sentences.filter((s) => s.stage !== 'z-q');
    const all = messages(p).join('\n');
    expect(all).toMatch(/curriculum "z-q": has 0 words, needs at least 10/);
    expect(all).toMatch(/curriculum "z-q": has 0 sentences, needs at least 2/);
  });

  it('wrong shape is rejected by the schema', () => {
    const raw = structuredClone(loadLanguage('it')) as unknown as { words: { source: string }[] };
    if (raw.words[0]) raw.words[0].source = 'internet';
    expect(lessonPackSchema.safeParse(raw).success).toBe(false);
  });
});

describe('samplePack (e2e builds)', () => {
  it('keeps every contrast word (S23), so contrast rounds have both sides', () => {
    const full = loadLanguage('it');
    const sample = samplePack(full);
    const ids = new Set(sample.words.map((w) => w.id));
    expect(sample.words.length).toBeLessThan(full.words.length / 2);
    for (const c of full.relations.contrasts)
      for (const w of c.words) expect(ids.has(w)).toBe(true);
  });
});
