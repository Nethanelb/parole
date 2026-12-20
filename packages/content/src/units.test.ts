import {
  buildSession,
  type CurriculumPosition,
  classStepId,
  classSteps,
  createRng,
  currentWords,
  earlierWords,
  emptyProgress,
  previewWords,
  type SchoolUnits,
  taughtFromStage,
} from '@parole/core';
import { describe, expect, it } from 'vitest';
import curriculumFile from '../data/it/curriculum.json' with { type: 'json' };
import unitsFile from '../data/it/units.json' with { type: 'json' };
import { loadLanguage } from './load';
import { curriculumFileStageSchema, type LessonPack, unitSchema } from './schema';
import { classPack, computeUnits, itemLettersOf, itemUnitsOf, unitDefs, unitItems } from './units';
import { thinUnits, validateCurriculumFiles, validatePack } from './validate';

const base = loadLanguage('it');
const units = unitDefs(base);
const at = (stageId: string): CurriculumPosition => ({ stageId, setBy: 'parent', ts: 0 });

/** The stage her class is on in a class pack. */
function classAt(school: SchoolUnits): CurriculumPosition {
  return at(classStepId(classSteps(units, school), school));
}

describe('units.json and curriculum.json', () => {
  it('agree: every unit in exactly one stage, the graph valid, the pack valid', () => {
    const stages = curriculumFileStageSchema.array().parse(curriculumFile);
    const unitFiles = unitSchema.array().parse(unitsFile);
    expect(validateCurriculumFiles(stages, unitFiles)).toEqual([]);
    expect(validatePack(base)).toEqual([]);
    expect(base.units).toHaveLength(unitFiles.length);
  });

  it('finds a unit in two stages, an unknown unit and a unit in no stage', () => {
    const stages = curriculumFileStageSchema.array().parse(curriculumFile);
    const unitFiles = unitSchema.array().parse(unitsFile);
    const broken = stages.map((s) =>
      s.id === 'm-p-l' ? { ...s, units: ['m', 'p', 's', 'nope'] } : s,
    );
    const errors = validateCurriculumFiles(broken, unitFiles)
      .map((e) => `${e.path}: ${e.message}`)
      .join('\n');
    expect(errors).toMatch(/unknown unit "nope"/);
    expect(errors).toMatch(/unit "s" is also in stage "m-p-l"/);
    expect(errors).toMatch(/units "l": is in no stage/);
  });

  it('reports a cycle through validatePack', () => {
    const looped = {
      ...base,
      units: base.units.map((u) => (u.id === 'vowels' ? { ...u, requires: ['m'] } : u)),
    };
    const messages = validatePack(looped).map((e) => e.message);
    expect(messages.some((m) => m.startsWith('cycle:'))).toBe(true);
  });

  it('builds each stage’s letters and patterns from its units', () => {
    const stage = (id: string) => base.curriculum.find((s) => s.id === id);
    expect(stage('c-g-hard')).toMatchObject({
      letters: ['c', 'g'],
      patterns: ['ca', 'co', 'cu', 'ga', 'go', 'gu'],
    });
    expect(stage('ch-gh')).toMatchObject({
      letters: ['h'],
      patterns: ['che', 'chi', 'ghe', 'ghi'],
    });
    expect(stage('clusters')?.patterns).toEqual(['inverse', 'cluster']);
  });

  it('lists the units with few words (none of the new units is empty)', () => {
    const thin = thinUnits(base, 1).map((u) => u.id);
    // No word needs these yet, on purpose (accento and apostrofo don't gate words).
    expect(thin).toEqual(expect.arrayContaining(['accento', 'apostrofo', 'sentences']));
    expect(thin).not.toContain('inverse');
    expect(thin).not.toContain('cia-gia');
  });
});

describe('computeUnits', () => {
  const need = (text: string) => computeUnits({ text }, base.units);
  it('lists every unit a word needs, in default order', () => {
    expect(need('mela')).toEqual(['vowels', 'm', 'l']);
    expect(need('ciao')).toEqual(['vowels', 'cia-gia']);
    expect(need('chiave')).toEqual(['vowels', 'v', 'che-chi']);
    expect(need('dente')).toEqual(['vowels', 't', 'n', 'd', 'inverse']);
    expect(need('treno')).toEqual(['vowels', 't', 'n', 'r', 'clusters']);
    expect(need('sempre')).toEqual(['vowels', 'm', 'p', 's', 'r', 'inverse', 'clusters']);
  });
});

describe('rule (golden): the default order changes nothing', () => {
  it.each(base.curriculum.map((s) => s.id))('stage %s: same pack, pools and sessions', (stage) => {
    const school = taughtFromStage(units, stage);
    const pack = classPack(base, school);
    // Words and sentences keep the stages stored in the JSON (written by the 12-stage code).
    expect(pack.curriculum).toEqual(base.curriculum);
    expect(pack.words).toEqual(base.words);
    expect(pack.sentences).toEqual(base.sentences);
    const pos = classAt(school);
    expect(pos.stageId).toBe(stage);
    const ids = (ws: readonly { id: string }[]) => ws.map((w) => w.id);
    expect(ids(currentWords(pack, pos))).toEqual(ids(currentWords(base, at(stage))));
    expect(ids(previewWords(pack, pos))).toEqual(ids(previewWords(base, at(stage))));
    expect(ids(earlierWords(pack, pos))).toEqual(ids(earlierWords(base, at(stage))));
    for (let seed = 1; seed <= 10; seed++) {
      const plan = (p: LessonPack, position: CurriculumPosition) =>
        buildSession({
          pack: p,
          position,
          progress: emptyProgress(),
          rng: createRng(seed),
          lastSessionStruggled: false,
          meetNew: true,
        });
      expect(plan(pack, pos)).toEqual(plan(base, at(stage)));
    }
  });
});

describe("rule: her class's order (N L P R, no M)", () => {
  const school = { taught: ['vowels', 'n', 'l', 'p', 'r'], newest: ['r'] };
  const pack = classPack(base, school);
  const pos = classAt(school);
  const needsM = (text: string) => computeUnits({ text }, base.units).includes('m');
  const text = (id: string) => base.words.find((w) => w.id === id)?.text ?? '';

  it('current words need R and only taught units', () => {
    expect(pos.stageId).toBe('r');
    const current = currentWords(pack, pos);
    expect(current.length).toBeGreaterThan(0);
    for (const w of current) {
      const need = computeUnits({ text: text(w.id) }, base.units);
      expect(need, w.id).toContain('r');
      expect(
        need.every((u) => school.taught.includes(u)),
        w.id,
      ).toBe(true);
    }
  });

  it('no word with M is current or review; M words are only previewed', () => {
    const notPreview = [...currentWords(pack, pos), ...earlierWords(pack, pos)];
    expect(notPreview.some((w) => needsM(text(w.id)))).toBe(false);
    expect(previewWords(pack, pos).some((w) => needsM(text(w.id)))).toBe(true);
  });

  it('every planned round with M is a preview (or its meet)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = buildSession({
        pack,
        position: pos,
        progress: emptyProgress(),
        rng: createRng(seed),
        lastSessionStruggled: false,
        meetNew: true,
      });
      for (const r of plan) {
        if (needsM(text(r.itemId))) expect(['preview', 'meet'], r.itemId).toContain(r.role);
      }
    }
  });
});

describe('unitItems (for core masteredUnits, S21)', () => {
  const pack = loadLanguage('it');
  const items = unitItems(pack, pack.words);
  it('a unit has its letters’ sound items and the words whose newest unit it is', () => {
    expect(items.get('m')).toContain('sound:m');
    expect(items.get('vowels')?.slice(0, 5)).toEqual([
      'sound:a',
      'sound:e',
      'sound:i',
      'sound:o',
      'sound:u',
    ]);
    // "mano" needs the vowels, M and N: it counts for the newest of them only.
    const holders = [...items].filter(([, ids]) => ids.includes('mano')).map(([u]) => u);
    expect(holders).toHaveLength(1);
    expect(['m', 'n']).toContain(holders[0]);
  });
  it('follows the order it is given (her class’s)', () => {
    const order = pack.units.map((u) => u.id);
    const nFirst = ['vowels', 'n', ...order.filter((id) => id !== 'vowels' && id !== 'n')];
    const mLast = [...nFirst.filter((id) => id !== 'm'), 'm'];
    expect(unitItems(pack, pack.words, mLast).get('m')).toContain('mano');
  });
});

describe('itemUnitsOf (for the plan’s preview limit, S22)', () => {
  const pack = loadLanguage('it');
  const unitsOf = itemUnitsOf(pack);

  it('a word needs the units of its letters', () => {
    const rana = pack.words.find((w) => w.text === 'rana');
    expect(rana).toBeDefined();
    expect(unitsOf(rana?.id as string)).toEqual(['vowels', 'n', 'r']);
  });

  it('a letter item needs the unit teaching that letter; a syllable item, its letters', () => {
    expect(unitsOf('sound:r')).toEqual(['r']);
    expect(unitsOf('see:b')).toEqual(['b']);
    expect(unitsOf('build:ma')).toEqual(['vowels', 'm']);
  });

  it('a sentence needs every unit of its words; an unknown id needs none', () => {
    const s = pack.sentences[0];
    expect(unitsOf(s?.id as string).length).toBeGreaterThan(0);
    expect(unitsOf('nope')).toEqual([]);
  });
});

describe('itemLettersOf (S23)', () => {
  it('the letters of its units that the item spells', () => {
    const lettersOf = itemLettersOf(loadLanguage('it'));
    const of = (id: string) => lettersOf(id).sort();
    // C and G hard are one unit: "cane" teaches C, not G (and its vowels).
    expect(of('cane')).toEqual(['a', 'c', 'e', 'n']);
    expect(of('gatto')).toEqual(['a', 'g', 'o', 't']);
    expect(of('sound:b')).toEqual(['b']);
    expect(of('build:ma')).toEqual(['a', 'm']);
    expect(of('word:d')).toEqual(['d']);
  });
});
