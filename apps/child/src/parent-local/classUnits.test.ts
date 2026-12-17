import { loadLanguage, unitDefs } from '@parole/content';
import { describe, expect, it } from 'vitest';
import { toggleNewest, toggleTaught } from './classUnits';

const units = unitDefs(loadLanguage('it'));
const start = { taught: ['vowels'], newest: ['vowels'] };

describe('ticking her class units', () => {
  it('ticks a unit with what it needs, and says which', () => {
    const r = toggleTaught(units, start, 'gn');
    expect(r.school.taught).toEqual(
      expect.arrayContaining(['c-g-soft', 'cia-gia', 'che-chi', 'n']),
    );
    expect(r.alsoTicked).toContain('c-g-hard');
    expect(r.alsoTicked).not.toContain('gn');
    // Ticking alone doesn't make it this week's.
    expect(r.school.newest).toEqual(['vowels']);
  });

  it('unticks a unit with what needs it, and drops their ⭐', () => {
    const ticked = toggleNewest(units, start, 'che-chi').school;
    expect(ticked.newest).toEqual(['vowels', 'che-chi']);
    const r = toggleTaught(units, ticked, 'c-g-hard');
    expect(r.school.taught).not.toContain('che-chi');
    expect(r.alsoUnticked).toEqual(['che-chi']);
    expect(r.school.newest).toEqual(['vowels']);
  });

  it('never unticks the vowels', () => {
    expect(toggleTaught(units, start, 'vowels').school).toEqual(start);
  });

  it("moves ⭐; with none left, the last ticked unit is this week's", () => {
    let school = toggleTaught(units, start, 'n').school;
    school = toggleNewest(units, school, 'n').school;
    expect(school.newest).toEqual(['vowels', 'n']);
    school = toggleNewest(units, school, 'vowels').school;
    expect(school.newest).toEqual(['n']);
    school = toggleNewest(units, school, 'n').school;
    expect(school.newest).toEqual(['n']);
  });
});
