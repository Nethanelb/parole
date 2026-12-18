import { loadCurriculum, loadLanguage } from '@parole/content';
import { describe, expect, it } from 'vitest';
import {
  accentTwin,
  badLength,
  badLetters,
  denied,
  looksForeign,
  parseList,
  parsePictures,
  parseSyllables,
} from './filters';
import { rareWords } from './freq';
import { BANK_TAG, importWords, newestUnit, RARE_TAG } from './import';
import { formatBank } from './report';

const base = loadLanguage('it');
const { curriculum, units } = loadCurriculum('it');
const lang = base.language;
const handMade = base.words.filter((w) => !w.tags.includes(BANK_TAG));
const pack = { curriculum, units, language: lang, words: handMade };

const run = (candidates: string[], extra: Partial<Parameters<typeof importWords>[0]> = {}) =>
  importWords({
    candidates,
    pack,
    deny: new Set(),
    syllables: new Map(),
    pictures: new Map(),
    ...extra,
  });
const reasonOf = (r: ReturnType<typeof run>, text: string) =>
  r.dropped.find((d) => d.text === text)?.reason;

describe('filters', () => {
  it('letters: lower-case Italian letters only, accented vowels allowed', () => {
    expect(badLetters('papà', lang)).toBeUndefined();
    expect(badLetters('Mario', lang)).toBeDefined();
    expect(badLetters('l’ape', lang)).toBeDefined();
    expect(badLetters('re2', lang)).toBeDefined();
  });
  it('length: 2 to 10 letters', () => {
    expect(badLength('a')).toBeDefined();
    expect(badLength('ho')).toBeUndefined();
    expect(badLength('cappuccino')).toBeUndefined();
    expect(badLength('marmellata1')).toBeDefined();
  });
  it('foreign: j k w x y, or an ending Italian words never have', () => {
    expect(looksForeign('kiwi', lang)).toBeDefined();
    expect(looksForeign('yogurt', lang)).toBeDefined();
    expect(looksForeign('sport', lang)).toBeDefined();
    expect(looksForeign('bus', lang)).toBeDefined();
    expect(looksForeign('il', lang)).toBeUndefined();
    expect(looksForeign('per', lang)).toBeUndefined();
    expect(looksForeign('non', lang)).toBeUndefined();
    expect(looksForeign('caffè', lang)).toBeUndefined();
  });
  it('accent twins: an accented word whose plain spelling is also a word', () => {
    expect(accentTwin('lì', new Set(['li', 'lì']))).toBeDefined();
    expect(accentTwin('lì', new Set(['lì']))).toBeUndefined();
    expect(accentTwin('li', new Set(['li', 'lì']))).toBeUndefined();
    expect(reasonOf(run(['metà', 'meta']), 'metà')).toBe('accent-twin');
  });
  it('deny list', () => {
    expect(denied('scemo', new Set(['scemo']))).toBeDefined();
    expect(denied('sole', new Set(['scemo']))).toBeUndefined();
  });
  it('list files: comments and blank lines are skipped', () => {
    expect(parseList('# M\nmio\n\n  mai  # adverb\n')).toEqual(['mio', 'mai']);
    expect(parseSyllables('zio = zi-o\n')).toEqual(new Map([['zio', ['zi', 'o']]]));
    expect(parsePictures('pesce 🐟\n')).toEqual(new Map([['pesce', '🐟']]));
  });
  it('frequency check: words missing from the list are rare', () => {
    expect(rareWords(['mano', 'aiuola', 'mano'], 'mano 80423\nsole 1000\n')).toEqual(['aiuola']);
  });
});

describe('importWords', () => {
  it('keeps a good word with its stage, unit, rule syllables and the bank tag', () => {
    const r = run(['pipa']);
    expect(r.words).toEqual([
      {
        id: 'pipa',
        text: 'pipa',
        syllables: ['pi', 'pa'],
        emoji: '',
        tags: [BANK_TAG],
        stage: 'm-p-l',
        source: 'base',
        reviewed: false,
      },
    ]);
    expect(r.perUnit.get('p')).toBe(1);
  });

  it('drops each filter’s words, with the reason', () => {
    const r = run(['kiwi', 'Roma', 'a', 'scemo', 'mano', 'pipa', 'pipa', 'io'], {
      deny: new Set(['scemo']),
    });
    expect(reasonOf(r, 'kiwi')).toBe('foreign');
    expect(reasonOf(r, 'Roma')).toBe('letters');
    expect(reasonOf(r, 'a')).toBe('length');
    expect(reasonOf(r, 'scemo')).toBe('denied');
    expect(reasonOf(r, 'mano')).toBe('hand-made');
    expect(reasonOf(r, 'pipa')).toBe('duplicate');
    expect(reasonOf(r, 'io')).toBe('vowels-only');
    expect(r.words.map((w) => w.text)).toEqual(['pipa']);
  });

  it('a word the curriculum can’t place is dropped (no unit teaches it)', () => {
    const noZ = curriculum.map((s) => ({ ...s, letters: s.letters.filter((l) => l !== 'z') }));
    const r = importWords({
      candidates: ['zona'],
      pack: { ...pack, curriculum: noZ },
      deny: new Set(),
      syllables: new Map(),
      pictures: new Map(),
    });
    expect(reasonOf(r, 'zona')).toBe('unplaceable');
  });

  it('unsure syllables wait for a person; a settled split is used', () => {
    expect(run(['mio']).unsure.map((u) => u.text)).toEqual(['mio']);
    const r = run(['mio'], { syllables: new Map([['mio', ['mi', 'o']]]) });
    expect(r.words[0]?.syllables).toEqual(['mi', 'o']);
    expect(reasonOf(run(['mio'], { syllables: new Map([['mio', ['ma', 'o']]]) }), 'mio')).toBe(
      'unsure-syllables',
    );
  });

  it('pictures: only from the curated map, never one another word already shows', () => {
    const fish = handMade.find((w) => w.emoji)?.emoji as string;
    const r = run(['pipa', 'pepe', 'remo'], {
      pictures: new Map([
        ['pipa', fish],
        ['pepe', '🌶️'],
        ['remo', '🌶️'],
      ]),
    });
    const emoji = Object.fromEntries(r.words.map((w) => [w.text, w.emoji]));
    expect(emoji).toEqual({ pipa: '', pepe: '🌶️', remo: '' });
  });

  it('rare words are tagged, not dropped', () => {
    expect(run(['pipa'], { rare: new Set(['pipa']) }).words[0]?.tags).toEqual([BANK_TAG, RARE_TAG]);
  });

  it('words are ordered by unit, then alphabetically; the newest unit counts', () => {
    const r = run(['remo', 'pipa', 'pepe']);
    expect(r.words.map((w) => w.text)).toEqual(['pepe', 'pipa', 'remo']);
    expect(newestUnit('remo', units)).toBe('r');
  });

  it('batch cap per unit: picture words first, then shorter words; the rest wait', () => {
    const r = run(['pipa', 'pepe', 'pomi', 'puma'], {
      maxPerUnit: 2,
      pictures: new Map([['puma', '🐾']]),
    });
    expect(r.words.map((w) => w.text)).toEqual(['pepe', 'puma']);
    expect(r.later.map((l) => l.text)).toEqual(['pipa', 'pomi']);
    expect(r.perUnit.get('p')).toBe(2);
  });

  it('formatBank writes one object per word, short arrays inline', () => {
    const text = formatBank(run(['pipa']).words);
    expect(text).toContain('"syllables": ["pi", "pa"],');
    expect(JSON.parse(text)).toHaveLength(1);
    expect(formatBank([])).toBe('[]\n');
  });
});
