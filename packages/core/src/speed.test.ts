import { describe, expect, it } from 'vitest';
import { applyAttempt, emptyProgress, type Progress } from './progress';
import { adaptClipId, letterSoundSpeed } from './speed';
import { attempt } from './testing';

function answers(results: boolean[], letter = 'm'): Progress {
  let p = emptyProgress();
  for (const correctFirstTry of results)
    p = applyAttempt(p, attempt({ itemId: `sound:${letter}`, correctFirstTry }));
  return p;
}

describe('letterSoundSpeed (rule: start at 75%, speed up as she gets the letter right)', () => {
  it('a new letter plays at learning speed (75%)', () => {
    expect(letterSoundSpeed(emptyProgress(), 'm')).toBe('sound');
  });

  it('two right answers → 88%, four → 100%', () => {
    expect(letterSoundSpeed(answers([true]), 'm')).toBe('sound');
    expect(letterSoundSpeed(answers([true, true]), 'm')).toBe('sound-mid');
    expect(letterSoundSpeed(answers([true, true, true, true]), 'M')).toBe('sound-fast');
  });

  it('a recent mistake goes back to 75%', () => {
    expect(letterSoundSpeed(answers([true, true, true, true, false]), 'm')).toBe('sound');
  });

  it('is per letter', () => {
    expect(letterSoundSpeed(answers([true, true, true, true], 'm'), 'n')).toBe('sound');
  });
});

describe('adaptClipId', () => {
  const fast = answers([true, true, true, true]);
  it('upgrades only letter sounds, and never a slow play', () => {
    expect(adaptClipId('it/letter/m/sound', fast)).toBe('it/letter/m/sound-fast');
    expect(adaptClipId('it/letter/m/sound', fast, { slow: true })).toBe('it/letter/m/sound');
    expect(adaptClipId('it/letter/b/name', fast)).toBe('it/letter/b/name');
    expect(adaptClipId('it/word/mano/normal', fast)).toBe('it/word/mano/normal');
  });
});
